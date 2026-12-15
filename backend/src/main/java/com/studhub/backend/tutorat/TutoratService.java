package com.studhub.backend.tutorat;

import java.time.LocalDateTime;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import com.studhub.backend.economy.TokenService;
import com.studhub.backend.notification.NotificationService;
import com.studhub.backend.utilisateur.Utilisateur;
import com.studhub.backend.utilisateur.UtilisateurRepository;

@Service
public class TutoratService {

    private final SeanceTutoratRepository seanceRepo;
    private final UtilisateurRepository utilisateurRepo;
    private final TokenService tokenService;
    private final NotificationService notificationService;

    public TutoratService(SeanceTutoratRepository seanceRepo, UtilisateurRepository utilisateurRepo,
                          TokenService tokenService, NotificationService notificationService) {
        this.seanceRepo = seanceRepo;
        this.utilisateurRepo = utilisateurRepo;
        this.tokenService = tokenService;
        this.notificationService = notificationService;
    }

    private SeanceTutorat seance(int id) {
        return seanceRepo.trouverParId(id)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Séance introuvable"));
    }

    private Utilisateur utilisateur(int matricule) {
        return utilisateurRepo.trouverParMatricule(matricule)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Utilisateur introuvable"));
    }

    public int publier(int matriculeTuteur, SeanceRequest r) {
        if (r.prixSeance() <= 0) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Le prix doit être positif");
        }
        if (r.dureeSeance() <= 0) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "La durée doit être positive");
        }
        if (r.dateHeure() == null || r.dateHeure().isBefore(LocalDateTime.now())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "La date doit être dans le futur");
        }
        return seanceRepo.creer(r, matriculeTuteur);
    }

    @Transactional
    public void reserver(int matricule, int idSeance) {
        SeanceTutorat s = seance(idSeance);
        if (s.idTuteur() == matricule) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Impossible de réserver sa propre séance");
        }
        if (s.dateHeure().isBefore(LocalDateTime.now())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Cette séance est déjà passée");
        }
        Utilisateur etudiant = utilisateur(matricule);

        if (!seanceRepo.reserver(idSeance, matricule)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Séance déjà réservée ou indisponible");
        }
        // Si le solde est insuffisant, l'exception annule aussi la réservation ci-dessus
        tokenService.bloquer(etudiant.idPortefeuille(), s.prixSeance(), idSeance);
        notificationService.notifier(
            s.idTuteur(),
            "TUTORAT",
            "Séance réservée",
            etudiant.nomAffiche() + " a réservé votre séance (" + s.prixSeance() + " STK). Suivez-la dans Mon profil.",
            "profile");
    }

    @Transactional
    public void terminer(int matricule, int idSeance) {
        SeanceTutorat s = seance(idSeance);
        if (s.idTuteur() != matricule) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Seul le tuteur peut terminer la séance");
        }
        if (!seanceRepo.changerStatut(idSeance, "RESERVEE", "TERMINEE")) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "La séance doit être réservée pour être terminée");
        }
        if (s.idEtudiant() != null) {
            notificationService.notifier(
                s.idEtudiant(),
                "TUTORAT",
                "Séance à confirmer",
                s.tuteurNomAffiche() + " a marqué la séance comme terminée. Confirmez-la dans Mon profil.",
                "profile");
        }
    }

    @Transactional
    public void valider(int matricule, int idSeance) {
        SeanceTutorat s = seance(idSeance);
        if (s.idEtudiant() == null || s.idEtudiant() != matricule) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Seul l'étudiant peut valider la séance");
        }
        if (!seanceRepo.changerStatut(idSeance, "TERMINEE", "VALIDEE")) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "La séance doit être terminée pour être validée");
        }
        Utilisateur tuteur = utilisateur(s.idTuteur());
        tokenService.liberer(idSeance, tuteur.idPortefeuille());
        String nomEtudiant = s.etudiantNomAffiche() != null ? s.etudiantNomAffiche() : "L'étudiant";
        notificationService.notifier(
            s.idTuteur(),
            "TUTORAT",
            "Séance validée",
            nomEtudiant + " a confirmé la séance. Votre paiement a été versé sur votre portefeuille.",
            "wallet");
    }

    @Transactional
    public void annuler(int matricule, int idSeance) {
        SeanceTutorat s = seance(idSeance);
        boolean estTuteur = s.idTuteur() == matricule;
        boolean estEtudiant = s.idEtudiant() != null && s.idEtudiant() == matricule;
        if (!estTuteur && !estEtudiant) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Vous n'êtes pas concerné par cette séance");
        }

        if ("DISPONIBLE".equals(s.statutSeance())) {
            if (!estTuteur) {
                throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Seul le tuteur peut annuler une séance non réservée");
            }
            if (!seanceRepo.changerStatut(idSeance, "DISPONIBLE", "ANNULEE")) {
                throw new ResponseStatusException(HttpStatus.CONFLICT, "La séance a changé d'état");
            }
        } else if ("RESERVEE".equals(s.statutSeance())) {
            if (!seanceRepo.changerStatut(idSeance, "RESERVEE", "ANNULEE")) {
                throw new ResponseStatusException(HttpStatus.CONFLICT, "La séance a changé d'état");
            }
            Utilisateur etudiant = utilisateur(s.idEtudiant());
            tokenService.rembourser(idSeance, etudiant.idPortefeuille());
            int destinataire = estTuteur ? s.idEtudiant() : s.idTuteur();
            String auteur = estTuteur ? s.tuteurNomAffiche() : etudiant.nomAffiche();
            notificationService.notifier(
                destinataire,
                "TUTORAT",
                "Séance annulée",
                auteur + " a annulé la séance de tutorat" + (estTuteur ? " (vous avez été remboursé)." : "."),
                "profile");
        } else {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Cette séance ne peut plus être annulée");
        }
    }
}