package com.studhub.backend.forum;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import com.studhub.backend.economy.TokenService;
import com.studhub.backend.utilisateur.Utilisateur;
import com.studhub.backend.utilisateur.UtilisateurRepository;

@Service
public class ForumService {

    private static final int RECOMPENSE_REPONSE_ACCEPTEE = 5;

    private final PostForumRepository postRepo;
    private final ReponseForumRepository reponseRepo;
    private final UtilisateurRepository utilisateurRepo;
    private final TokenService tokenService;

    public ForumService(PostForumRepository postRepo, ReponseForumRepository reponseRepo,
                        UtilisateurRepository utilisateurRepo, TokenService tokenService) {
        this.postRepo = postRepo;
        this.reponseRepo = reponseRepo;
        this.utilisateurRepo = utilisateurRepo;
        this.tokenService = tokenService;
    }

    @Transactional
    public void accepterReponse(int matriculeDemandeur, int idReponse) {
        ReponseForum reponse = reponseRepo.trouverParId(idReponse)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Réponse introuvable"));
        PostForum post = postRepo.trouverParId(reponse.idPoste())
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Post introuvable"));

        if (post.idMatriculeEcam() != matriculeDemandeur) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Seul l'auteur de la question peut accepter une réponse");
        }
        if (reponse.idMatriculeEcam() == matriculeDemandeur) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Impossible d'accepter sa propre réponse");
        }
        if (reponseRepo.existeAcceptee(post.idPoste())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Une réponse est déjà acceptée");
        }

        Utilisateur auteurReponse = utilisateurRepo.trouverParMatricule(reponse.idMatriculeEcam())
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Auteur de la réponse introuvable"));

        reponseRepo.marquerAcceptee(idReponse);
        tokenService.creer(auteurReponse.idPortefeuille(), RECOMPENSE_REPONSE_ACCEPTEE, "REPONSE_ACCEPTEE");
    }
}