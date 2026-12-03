package com.studhub.backend.cours;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import com.studhub.backend.economy.TokenService;
import com.studhub.backend.utilisateur.Utilisateur;
import com.studhub.backend.utilisateur.UtilisateurRepository;

@Service
public class CoursService {

    private final CoursRepository coursRepo;
    private final UtilisateurRepository utilisateurRepo;
    private final TokenService tokenService;

    public CoursService(CoursRepository coursRepo, UtilisateurRepository utilisateurRepo,
                        TokenService tokenService) {
        this.coursRepo = coursRepo;
        this.utilisateurRepo = utilisateurRepo;
        this.tokenService = tokenService;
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