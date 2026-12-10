package com.studhub.backend.marketplace;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import com.studhub.backend.economy.TokenService;
import com.studhub.backend.utilisateur.Utilisateur;
import com.studhub.backend.utilisateur.UtilisateurRepository;

@Service
public class MarketplaceService {

    private final OffreRepository offreRepo;
    private final TransactionRepository transactionRepo;
    private final AvisRepository avisRepo;
    private final UtilisateurRepository utilisateurRepo;
    private final TokenService tokenService;
    private final StockageImageService stockageImage;

    public MarketplaceService(OffreRepository offreRepo, TransactionRepository transactionRepo,
                              AvisRepository avisRepo, UtilisateurRepository utilisateurRepo,
                              TokenService tokenService, StockageImageService stockageImage) {
        this.offreRepo = offreRepo;
        this.transactionRepo = transactionRepo;
        this.avisRepo = avisRepo;
        this.utilisateurRepo = utilisateurRepo;
        this.tokenService = tokenService;
        this.stockageImage = stockageImage;
    }

    @Transactional
    public int acheter(int matriculeAcheteur, int idOffre) {
        Offre offre = offreRepo.trouverParId(idOffre)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Offre introuvable"));

        if (offre.idMatriculeEcam() == matriculeAcheteur) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Impossible d'acheter sa propre offre");
        }

        Utilisateur acheteur = utilisateurRepo.trouverParMatricule(matriculeAcheteur)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Acheteur introuvable"));
        Utilisateur vendeur = utilisateurRepo.trouverParMatricule(offre.idMatriculeEcam())
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Vendeur introuvable"));

        // Réserve l'offre en premier : un seul acheteur peut réussir
        if (!offreRepo.marquerIndisponible(idOffre)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Offre déjà vendue");
        }

        // Si le solde est insuffisant, l'exception annule aussi le marquage ci-dessus
        tokenService.transferer(acheteur.idPortefeuille(), vendeur.idPortefeuille(),
                                offre.prix(), "ACHAT_OFFRE");

        return transactionRepo.enregistrer(idOffre, matriculeAcheteur, offre.prix(), "VALIDE");
    }

    /**
     * Enregistre la note (1..5) d'un acheteur pour le vendeur suite à une transaction validée.
     * Vérifie strictement : transaction existante et validée, demandeur == acheteur, pas d'auto-notation,
     * et une seule note par transaction.
     */
    @Transactional
    public void noterTransaction(int matriculeDemandeur, int idTransaction, int note, String commentaire) {
        if (note < 1 || note > 5) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "La note doit être comprise entre 1 et 5");
        }

        TransactionMarketplace tx = transactionRepo.trouverParId(idTransaction)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Transaction introuvable"));

        if (tx.idMatriculeEcam() != matriculeDemandeur) {
            throw new ResponseStatusException(
                HttpStatus.FORBIDDEN, "Seul l'acheteur de cette annonce peut noter le vendeur");
        }
        if (!"VALIDE".equals(tx.statut())) {
            throw new ResponseStatusException(
                HttpStatus.BAD_REQUEST, "Seule une vente finalisée peut être notée");
        }

        Offre offre = offreRepo.trouverParId(tx.idOffre())
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Offre associée introuvable"));

        if (offre.idMatriculeEcam() == matriculeDemandeur) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Impossible de se noter soi-même");
        }

        String commNettoye = (commentaire == null || commentaire.isBlank()) ? null : commentaire.trim();
        if (!avisRepo.creer(idTransaction, matriculeDemandeur, offre.idMatriculeEcam(), note, commNettoye)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Vous avez déjà noté cette transaction");
        }
    }

    /** Supprime une offre appartenant à l'utilisateur connecté tant qu'elle n'est pas encore vendue. */
    @Transactional
    public void supprimerOffre(int matriculeDemandeur, int idOffre) {
        Offre offre = offreRepo.trouverParId(idOffre)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Offre introuvable"));

        if (offre.idMatriculeEcam() != matriculeDemandeur) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Vous ne pouvez supprimer que vos propres annonces");
        }
        if (!offre.disponible()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Impossible de supprimer une annonce déjà vendue");
        }
        if (!offreRepo.supprimerDisponible(idOffre, matriculeDemandeur)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "L'annonce a changé d'état");
        }

        if (offre.images() != null) {
            offre.images().forEach(stockageImage::supprimerSilencieusement);
        }
    }
}