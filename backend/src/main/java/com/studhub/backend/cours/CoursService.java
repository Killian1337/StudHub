package com.studhub.backend.cours;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

import com.studhub.backend.economy.TokenService;
import com.studhub.backend.utilisateur.Utilisateur;
import com.studhub.backend.utilisateur.UtilisateurRepository;

@Service
public class CoursService {

    private final CoursRepository coursRepo;
    private final UtilisateurRepository utilisateurRepo;
    private final TokenService tokenService;
    private final StockageService stockageService;

    public CoursService(CoursRepository coursRepo, UtilisateurRepository utilisateurRepo,
                        TokenService tokenService, StockageService stockageService) {
        this.coursRepo = coursRepo;
        this.utilisateurRepo = utilisateurRepo;
        this.tokenService = tokenService;
        this.stockageService = stockageService;
    }

    public int publier(int matricule, String titre, String description, int prix,
                       int idMatiere, MultipartFile fichier) {
        if (titre == null || titre.isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Titre obligatoire");
        }
        if (prix < 0) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Prix invalide");
        }
        String nomStocke = stockageService.enregistrerPdf(fichier);
        return coursRepo.creer(new Cours(0, titre, description, nomStocke,
            fichier.getOriginalFilename(), null, prix, "EN_ATTENTE", idMatiere, matricule));
    }

    public Cours autoriserTelechargement(int idCours, int matricule) {
        Cours cours = coursRepo.trouverParId(idCours)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Cours introuvable"));
        boolean estAuteur = cours.idMatriculeEcam() == matricule;
        if (!estAuteur && !coursRepo.aAcces(matricule, idCours)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Achète d'abord ce cours");
        }
        return cours;
    }

    @Transactional
    public void acheter(int matricule, int idCours) {
        Cours cours = coursRepo.trouverParId(idCours)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Cours introuvable"));

        if (!"VALIDE".equals(cours.statutCours())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Cours non disponible");
        }
        if (cours.idMatriculeEcam() == matricule || coursRepo.aAcces(matricule, idCours)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Accès déjà acquis");
        }

        Utilisateur acheteur = utilisateurRepo.trouverParMatricule(matricule)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Acheteur introuvable"));
        Utilisateur auteur = utilisateurRepo.trouverParMatricule(cours.idMatriculeEcam())
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Auteur introuvable"));

        int prix = cours.prix();
        if (prix > 0) {
            tokenService.transferer(acheteur.idPortefeuille(), auteur.idPortefeuille(),
                                    prix, "ACHAT_COURS");
        }
        coursRepo.enregistrerAcces(matricule, idCours, prix);
    }
}