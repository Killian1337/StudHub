package com.studhub.backend.forum;

import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyString;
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
@DisplayName("ForumService — acceptation de réponse et récompense +5 STK")
class ForumServiceTest {

    private static final int MAT_AUTEUR_POST = 21001;
    private static final int MAT_REPONDEUR = 21002;
    private static final int MAT_TIERS = 21003;

    @Mock private PostForumRepository postRepo;
    @Mock private ReponseForumRepository reponseRepo;
    @Mock private UtilisateurRepository utilisateurRepo;
    @Mock private TokenService tokenService;
    @Mock private NotificationService notificationService;

    @InjectMocks
    private ForumService service;

    @Test
    @DisplayName("accepterReponse : verse +5 STK à l'auteur de la réponse")
    void accepterReponseVerseRecompense() {
        PostForum post = new PostForum(10, "Question Java", "Aide ?", LocalDateTime.now(), MAT_AUTEUR_POST);
        ReponseForum reponse = new ReponseForum(20, "Voici la solution", LocalDateTime.now(), false, 10, MAT_REPONDEUR);
        Utilisateur repondeur = new Utilisateur(MAT_REPONDEUR, "Martin", "Lucas", "h", "21002@ecam.be", 44);

        when(reponseRepo.trouverParId(20)).thenReturn(Optional.of(reponse));
        when(postRepo.trouverParId(10)).thenReturn(Optional.of(post));
        when(reponseRepo.existeAcceptee(10)).thenReturn(false);
        when(utilisateurRepo.trouverParMatricule(MAT_REPONDEUR)).thenReturn(Optional.of(repondeur));

        service.accepterReponse(MAT_AUTEUR_POST, 20);

        verify(reponseRepo).marquerAcceptee(20);
        verify(tokenService).creer(44, 5, "REPONSE_ACCEPTEE");
    }

    @Test
    @DisplayName("accepterReponse : refuse auto-acceptation, tiers et double acceptation sans verser de STK")
    void accepterReponseBloqueAbus() {
        PostForum post = new PostForum(10, "Question Java", "Aide ?", LocalDateTime.now(), MAT_AUTEUR_POST);
        ReponseForum autoReponse = new ReponseForum(21, "Moi-même", LocalDateTime.now(), false, 10, MAT_AUTEUR_POST);
        ReponseForum reponse = new ReponseForum(20, "Solution", LocalDateTime.now(), false, 10, MAT_REPONDEUR);

        when(postRepo.trouverParId(10)).thenReturn(Optional.of(post));
        when(reponseRepo.trouverParId(21)).thenReturn(Optional.of(autoReponse));
        when(reponseRepo.trouverParId(20)).thenReturn(Optional.of(reponse));

        assertThatThrownBy(() -> service.accepterReponse(MAT_AUTEUR_POST, 21))
            .isInstanceOf(ResponseStatusException.class)
            .extracting(e -> ((ResponseStatusException) e).getStatusCode())
            .isEqualTo(HttpStatus.BAD_REQUEST);

        assertThatThrownBy(() -> service.accepterReponse(MAT_TIERS, 20))
            .isInstanceOf(ResponseStatusException.class)
            .extracting(e -> ((ResponseStatusException) e).getStatusCode())
            .isEqualTo(HttpStatus.FORBIDDEN);

        when(reponseRepo.existeAcceptee(10)).thenReturn(true);
        assertThatThrownBy(() -> service.accepterReponse(MAT_AUTEUR_POST, 20))
            .isInstanceOf(ResponseStatusException.class)
            .extracting(e -> ((ResponseStatusException) e).getStatusCode())
            .isEqualTo(HttpStatus.CONFLICT);

        verify(tokenService, never()).creer(anyInt(), anyInt(), anyString());
    }
}
