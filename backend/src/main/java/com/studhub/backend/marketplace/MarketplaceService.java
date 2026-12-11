package com.studhub.backend.marketplace;

import java.util.List;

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
        utilisateurRepo.trouverParMatricule(offre.idMatriculeEcam())
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Vendeur introuvable"));

        // Réserve l'offre en premier : un seul acheteur peut réussir
        if (!offreRepo.marquerIndisponible(idOffre)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Offre déjà réservée ou vendue");
        }

        // Crée la transaction en attente de double validation puis bloque les tokens en séquestre.
        // Si le solde est insuffisant, l'exception rollback aussi le marquage et la transaction.
        int idTransaction = transactionRepo.enregistrer(idOffre, matriculeAcheteur, offre.prix(), "EN_SEQUESTRE");
        tokenService.bloquerMarketplace(acheteur.idPortefeuille(), offre.prix(), idTransaction);
        return idTransaction;
    }

    /**
     * Double validation lors de la rencontre : acheteur ET vendeur doivent confirmer.
     * Dès que la 2e partie valide, le séquestre est libéré vers le vendeur (moins la commission banque).
     */
    @Transactional
    public String validerTransaction(int matriculeDemandeur, int idTransaction) {
        TransactionMarketplace tx = transactionRepo.trouverParId(idTransaction)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Transaction introuvable"));

        boolean estAcheteur = tx.idMatriculeEcam() == matriculeDemandeur;
        boolean estVendeur = tx.idVendeur() == matriculeDemandeur;
        if (!estAcheteur && !estVendeur) {
            throw new ResponseStatusException(
                HttpStatus.FORBIDDEN, "Vous n'êtes pas concerné par cette transaction");
        }
        if (!"EN_SEQUESTRE".equals(tx.statut())) {
            throw new ResponseStatusException(
                HttpStatus.CONFLICT, "Cette transaction n'est plus en attente de validation");
        }

        boolean enregistre = estAcheteur
            ? transactionRepo.marquerValideAcheteur(idTransaction)
            : transactionRepo.marquerValideVendeur(idTransaction);
        if (!enregistre) {
            throw new ResponseStatusException(
                HttpStatus.CONFLICT, "Vous avez déjà confirmé cette remise");
        }

        if (transactionRepo.finaliserSiDoubleValidation(idTransaction)) {
            Utilisateur vendeur = utilisateurRepo.trouverParMatricule(tx.idVendeur())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Vendeur introuvable"));
            tokenService.libererMarketplace(idTransaction, vendeur.idPortefeuille());
            return "Remise confirmée par les deux parties : les tokens ont été versés au vendeur";
        }

        return "Votre validation est enregistrée : en attente de la confirmation de l'autre partie";
    }

    /**
     * Annule une transaction encore en séquestre (par l'acheteur ou le vendeur) :
     * rembourse intégralement l'acheteur et remet l'annonce en ligne.
     */
    @Transactional
    public String annulerTransaction(int matriculeDemandeur, int idTransaction) {
        TransactionMarketplace tx = transactionRepo.trouverParId(idTransaction)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Transaction introuvable"));

        boolean estAcheteur = tx.idMatriculeEcam() == matriculeDemandeur;
        boolean estVendeur = tx.idVendeur() == matriculeDemandeur;
        if (!estAcheteur && !estVendeur) {
            throw new ResponseStatusException(
                HttpStatus.FORBIDDEN, "Vous n'êtes pas concerné par cette transaction");
        }
        if (!transactionRepo.annulerSiEnSequestre(idTransaction)) {
            throw new ResponseStatusException(
                HttpStatus.CONFLICT, "Cette transaction ne peut plus être annulée");
        }

        Utilisateur acheteur = utilisateurRepo.trouverParMatricule(tx.idMatriculeEcam())
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Acheteur introuvable"));
        tokenService.rembourserMarketplace(idTransaction, acheteur.idPortefeuille());
        offreRepo.marquerDisponible(tx.idOffre());
        return "Transaction annulée : les tokens en séquestre ont été remboursés et l'annonce remise en ligne";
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
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Impossible de supprimer une annonce déjà réservée ou vendue");
        }
        if (offreRepo.aDesTransactions(idOffre)) {
            if (!offreRepo.marquerIndisponible(idOffre)) {
                throw new ResponseStatusException(HttpStatus.CONFLICT, "L'annonce a changé d'état");
            }
            return;
        }
        if (!offreRepo.supprimerDisponible(idOffre, matriculeDemandeur)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "L'annonce a changé d'état");
        }

        if (offre.images() != null) {
            offre.images().forEach(stockageImage::supprimerSilencieusement);
        }
    }

    /** Profil public d'un vendeur : nom affiché (Prénom N.), note moyenne, ventes, annonces en ligne et avis. */
    public VendeurProfileResponse profilVendeur(int matricule) {
        Utilisateur vendeur = utilisateurRepo.trouverParMatricule(matricule)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Vendeur introuvable"));

        String nomAffiche = OffreRepository.formaterNomVendeur(
            vendeur.prenom(), vendeur.nom(), vendeur.idMatriculeEcam());
        List<Offre> offresDisponibles = offreRepo.listerDisponiblesParVendeur(matricule);
        List<VendeurProfileResponse.AvisPublic> avis = avisRepo.listerParVendeur(matricule);
        int nbVentes = offreRepo.compterVentesParVendeur(matricule);
        Double noteMoyenne = avis.isEmpty()
            ? null
            : avis.stream().mapToInt(VendeurProfileResponse.AvisPublic::note).average().orElse(0.0);

        return new VendeurProfileResponse(
            matricule, nomAffiche, noteMoyenne, avis.size(), nbVentes, offresDisponibles, avis);
    }
}