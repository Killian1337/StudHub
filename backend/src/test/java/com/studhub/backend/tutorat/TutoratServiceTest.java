package com.studhub.backend.tutorat;

import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.time.LocalDateTime;
import java.util.Optional;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import com.studhub.backend.economy.TokenService;
import com.studhub.backend.notification.NotificationService;
import com.studhub.backend.utilisateur.Utilisateur;
import com.studhub.backend.utilisateur.UtilisateurRepository;

@ExtendWith(MockitoExtension.class)
@DisplayName("TutoratService — cycle de réservation, validation, annulation et notation")
class TutoratServiceTest {

    private static final int MAT_TUTEUR = 21001;
    private static final int MAT_ETUDIANT = 21002;
    private static final int MAT_TIERS = 21003;

    @Mock private SeanceTutoratRepository seanceRepo;
    @Mock private AvisTutoratRepository avisRepo;
    @Mock private UtilisateurRepository utilisateurRepo;
    @Mock private TokenService tokenService;
    @Mock private NotificationService notificationService;

    @InjectMocks
    private TutoratService service;

    private static Utilisateur user(int mat, int idPortefeuille) {
        return new Utilisateur(mat, "Nom", "Prenom", "hash", mat + "@ecam.be", idPortefeuille);
    }

    private static SeanceTutorat seance(int id, String statut, LocalDateTime date, Integer etudiant) {
        return new SeanceTutorat(id, "Révision maths", 25, statut, date, 60, 1,
            MAT_TUTEUR, etudiant, "Tuteur T.", etudiant != null ? "Etudiant E." : null,
            null, 0, null, null);
    }

    @Test
    @DisplayName("reserver : interdit de réserver sa propre séance ou une séance passée")
    void reserverRefusePropreSeanceOuPassee() {
        when(seanceRepo.trouverParId(1)).thenReturn(
            Optional.of(seance(1, "DISPONIBLE", LocalDateTime.now().plusDays(1), null)));

        assertThatThrownBy(() -> service.reserver(MAT_TUTEUR, 1))
            .isInstanceOf(ResponseStatusException.class)
            .extracting(e -> ((ResponseStatusException) e).getStatusCode())
            .isEqualTo(HttpStatus.BAD_REQUEST);

        when(seanceRepo.trouverParId(2)).thenReturn(
            Optional.of(seance(2, "DISPONIBLE", LocalDateTime.now().minusHours(2), null)));

        assertThatThrownBy(() -> service.reserver(MAT_ETUDIANT, 2))
            .isInstanceOf(ResponseStatusException.class)
            .extracting(e -> ((ResponseStatusException) e).getStatusCode())
            .isEqualTo(HttpStatus.BAD_REQUEST);

        verify(tokenService, never()).bloquer(anyInt(), anyInt(), anyInt());
    }

    @Test
    @DisplayName("valider : seul l'étudiant inscrit peut valider une séance TERMINEE et libérer les STK")
    void validerReserveEtudiantSurSeanceTerminee() {
        when(seanceRepo.trouverParId(1)).thenReturn(
            Optional.of(seance(1, "TERMINEE", LocalDateTime.now().plusDays(1), MAT_ETUDIANT)));

        assertThatThrownBy(() -> service.valider(MAT_TUTEUR, 1))
            .isInstanceOf(ResponseStatusException.class)
            .extracting(e -> ((ResponseStatusException) e).getStatusCode())
            .isEqualTo(HttpStatus.FORBIDDEN);

        when(seanceRepo.changerStatut(1, "TERMINEE", "VALIDEE")).thenReturn(true);
        when(utilisateurRepo.trouverParMatricule(MAT_TUTEUR)).thenReturn(Optional.of(user(MAT_TUTEUR, 11)));

        service.valider(MAT_ETUDIANT, 1);

        verify(tokenService).liberer(1, 11);
    }

    @Test
    @DisplayName("annuler : séance RESERVEE rembourse l'étudiant ; impossible d'annuler après TERMINEE/VALIDEE")
    void annulerRembourseOuRefuseSiTerminee() {
        when(seanceRepo.trouverParId(1)).thenReturn(
            Optional.of(seance(1, "RESERVEE", LocalDateTime.now().plusDays(1), MAT_ETUDIANT)));
        when(seanceRepo.changerStatut(1, "RESERVEE", "ANNULEE")).thenReturn(true);
        when(utilisateurRepo.trouverParMatricule(MAT_ETUDIANT)).thenReturn(Optional.of(user(MAT_ETUDIANT, 12)));

        service.annuler(MAT_ETUDIANT, 1);

        verify(tokenService).rembourser(1, 12);
        verify(tokenService, never()).liberer(anyInt(), anyInt());

        when(seanceRepo.trouverParId(2)).thenReturn(
            Optional.of(seance(2, "VALIDEE", LocalDateTime.now().plusDays(1), MAT_ETUDIANT)));

        assertThatThrownBy(() -> service.annuler(MAT_ETUDIANT, 2))
            .isInstanceOf(ResponseStatusException.class)
            .extracting(e -> ((ResponseStatusException) e).getStatusCode())
            .isEqualTo(HttpStatus.CONFLICT);
    }

    @Test
    @DisplayName("noterSeance : refusé pour un tiers ou sur une séance non VALIDEE")
    void noterSeanceVerifieEtudiantEtStatut() {
        when(seanceRepo.trouverParId(1)).thenReturn(
            Optional.of(seance(1, "RESERVEE", LocalDateTime.now().plusDays(1), MAT_ETUDIANT)));

        assertThatThrownBy(() -> service.noterSeance(MAT_TIERS, 1, 5, "Bien"))
            .isInstanceOf(ResponseStatusException.class)
            .extracting(e -> ((ResponseStatusException) e).getStatusCode())
            .isEqualTo(HttpStatus.FORBIDDEN);

        assertThatThrownBy(() -> service.noterSeance(MAT_ETUDIANT, 1, 5, "Bien"))
            .isInstanceOf(ResponseStatusException.class)
            .extracting(e -> ((ResponseStatusException) e).getStatusCode())
            .isEqualTo(HttpStatus.BAD_REQUEST);

        verify(avisRepo, never()).creer(anyInt(), anyInt(), anyInt(), anyInt(), org.mockito.ArgumentMatchers.any());
    }
}
