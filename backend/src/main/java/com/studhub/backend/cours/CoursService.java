package com.studhub.backend.cours;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

import com.studhub.backend.economy.TokenService;
import com.studhub.backend.notification.NotificationService;
import com.studhub.backend.utilisateur.Utilisateur;
import com.studhub.backend.utilisateur.UtilisateurRepository;

@Service
public class CoursService {

    private static final int SEUIL_VOTES = 3;
    private static final int RECOMPENSE_AUTEUR = 10;

    private final CoursRepository coursRepo;
    private final UtilisateurRepository utilisateurRepo;
    private final TokenService tokenService;
    private final StockagePdfService stockagePdfService;
    private final NotificationService notificationService;

    public CoursService(CoursRepository coursRepo, UtilisateurRepository utilisateurRepo,
                        TokenService tokenService, StockagePdfService stockagePdfService,
                        NotificationService notificationService) {
        this.coursRepo = coursRepo;
        this.utilisateurRepo = utilisateurRepo;
        this.tokenService = tokenService;
        this.stockagePdfService = stockagePdfService;
        this.notificationService = notificationService;
    }

    public int publier(int matricule, String titre, String description, int prix,
                       int idMatiere, MultipartFile fichier) {
        if (titre == null || titre.isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Titre obligatoire");
        }
        if (prix < 0) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Prix invalide");
        }
        String nomStocke = stockagePdfService.enregistrerPdf(fichier);
        return coursRepo.creer(new Cours(0, titre, description, nomStocke,
            fichier.getOriginalFilename(), null, prix, "VALIDE", idMatiere, matricule));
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
        notificationService.notifier(
            auteur.idMatriculeEcam(),
            "COURS",
            "Cours acheté",
            acheteur.nomAffiche() + " a débloqué votre cours « " + cours.titre() + " »"
                + (prix > 0 ? " (" + prix + " STK)." : " (gratuit)."),
            prix > 0 ? "wallet" : "cours");
    }

    @Transactional
    public String voter(int matricule, int idCours, boolean pour) {
        Cours cours = coursRepo.trouverParId(idCours)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Cours introuvable"));

        if (!"VALIDE".equals(cours.statutCours())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Ce cours n'accepte plus de votes");
        }
        if (cours.idMatriculeEcam() == matricule) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Tu ne peux pas voter pour ton propre cours");
        }
        if (!coursRepo.aAcces(matricule, idCours)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Seuls les acheteurs peuvent voter");
        }
        if (!coursRepo.voter(idCours, matricule, pour ? 1 : -1)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Tu as déjà voté pour ce cours");
        }

        if (coursRepo.compterVotes(idCours, 1) >= SEUIL_VOTES && coursRepo.marquerRecompenseVersee(idCours)) {
            Utilisateur auteur = utilisateurRepo.trouverParMatricule(cours.idMatriculeEcam())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Auteur introuvable"));
            tokenService.creer(auteur.idPortefeuille(), RECOMPENSE_AUTEUR, "RECOMPENSE_COURS");
            notificationService.notifier(
                auteur.idMatriculeEcam(),
                "COURS",
                "Récompense qualité (+" + RECOMPENSE_AUTEUR + " STK)",
                "Votre cours « " + cours.titre() + " » a atteint " + SEUIL_VOTES + " votes positifs !",
                "wallet");
            return "Vote enregistré : l'auteur reçoit " + RECOMPENSE_AUTEUR + " STK";
        }
        if (coursRepo.compterVotes(idCours, -1) >= SEUIL_VOTES
                && coursRepo.changerStatut(idCours, "VALIDE", "MASQUE")) {
            return "Vote enregistré : le cours est masqué";
        }
        return "Vote enregistré";
    }
}