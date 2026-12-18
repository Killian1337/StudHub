package com.studhub.backend.tutorat;

import java.time.LocalDateTime;
import java.util.List;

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
    private final AvisTutoratRepository avisRepo;
    private final UtilisateurRepository utilisateurRepo;
    private final TokenService tokenService;
    private final NotificationService notificationService;

    public TutoratService(SeanceTutoratRepository seanceRepo, AvisTutoratRepository avisRepo,
                          UtilisateurRepository utilisateurRepo, TokenService tokenService,
                          NotificationService notificationService) {
        this.seanceRepo = seanceRepo;
        this.avisRepo = avisRepo;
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

    private static void validerSeance(SeanceRequest r) {
        if (r.prixSeance() <= 0) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Le prix doit être positif");
        }
        if (r.dureeSeance() <= 0) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "La durée doit être positive");
        }
        if (r.dateHeure() == null || r.dateHeure().isBefore(LocalDateTime.now())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "La date doit être dans le futur");
        }
    }

    public int publier(int matriculeTuteur, SeanceRequest r) {
        validerSeance(r);
        return seanceRepo.creer(r, matriculeTuteur);
    }

    @Transactional
    public SeanceTutorat modifier(int matriculeTuteur, int idSeance, SeanceRequest r) {
        SeanceTutorat s = seance(idSeance);
        if (s.idTuteur() != matriculeTuteur) {
            throw new ResponseStatusException(
                HttpStatus.FORBIDDEN, "Vous ne pouvez modifier que vos propres séances");
        }
        if (!"DISPONIBLE".equals(s.statutSeance())) {
            throw new ResponseStatusException(
                HttpStatus.CONFLICT, "Impossible de modifier une séance déjà réservée ou terminée");
        }
        validerSeance(r);
        if (!seanceRepo.modifierDisponible(idSeance, matriculeTuteur, r)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "La séance a changé d'état");
        }
        return seance(idSeance);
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

    /**
     * Enregistre la note (1..5) d'un étudiant pour le tuteur après une séance validée.
     * Vérifie strictement : séance validée, demandeur == étudiant inscrit, pas d'auto-notation, 1 avis par séance.
     */
    @Transactional
    public void noterSeance(int matriculeDemandeur, int idSeance, int note, String commentaire) {
        if (note < 1 || note > 5) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "La note doit être comprise entre 1 et 5");
        }

        SeanceTutorat s = seance(idSeance);
        if (s.idEtudiant() == null || s.idEtudiant() != matriculeDemandeur) {
            throw new ResponseStatusException(
                HttpStatus.FORBIDDEN, "Seul l'étudiant inscrit à cette séance peut noter le tuteur");
        }
        if (!"VALIDEE".equals(s.statutSeance())) {
            throw new ResponseStatusException(
                HttpStatus.BAD_REQUEST, "Seule une séance validée peut être notée");
        }
        if (s.idTuteur() == matriculeDemandeur) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Impossible de se noter soi-même");
        }

        String commNettoye = (commentaire == null || commentaire.isBlank()) ? null : commentaire.trim();
        if (!avisRepo.creer(idSeance, matriculeDemandeur, s.idTuteur(), note, commNettoye)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Vous avez déjà noté cette séance");
        }

        String nomEtudiant = s.etudiantNomAffiche() != null ? s.etudiantNomAffiche() : "Un étudiant";
        notificationService.notifier(
            s.idTuteur(),
            "AVIS",
            "Nouvel avis tuteur reçu",
            nomEtudiant + " vous a attribué " + note + "/5 pour votre séance de tutorat.",
            "profile");
    }

    /** Profil public d'un tuteur : nom affiché (Prénom N.), note moyenne, séances validées, séances disponibles et avis. */
    public TuteurProfilResponse profilTuteur(int matricule) {
        Utilisateur tuteur = utilisateur(matricule);
        List<SeanceTutorat> seancesDisponibles = seanceRepo.listerDisponiblesParTuteur(matricule);
        List<TuteurProfilResponse.AvisPublic> avis = avisRepo.listerParTuteur(matricule);
        int nbValidees = seanceRepo.compterValideesParTuteur(matricule);
        Double noteMoyenne = avis.isEmpty()
            ? null
            : avis.stream().mapToInt(TuteurProfilResponse.AvisPublic::note).average().orElse(0.0);

        return new TuteurProfilResponse(
            matricule, tuteur.nomAffiche(), noteMoyenne, avis.size(), nbValidees, seancesDisponibles, avis);
    }
}