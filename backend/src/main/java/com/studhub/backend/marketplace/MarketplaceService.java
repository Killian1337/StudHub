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
    private final UtilisateurRepository utilisateurRepo;
    private final TokenService tokenService;

    public MarketplaceService(OffreRepository offreRepo, TransactionRepository transactionRepo,
                              UtilisateurRepository utilisateurRepo, TokenService tokenService) {
        this.offreRepo = offreRepo;
        this.transactionRepo = transactionRepo;
        this.utilisateurRepo = utilisateurRepo;
        this.tokenService = tokenService;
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
}