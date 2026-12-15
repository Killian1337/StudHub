package com.studhub.backend.auth;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.util.Optional;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.server.ResponseStatusException;

import com.studhub.backend.utilisateur.Utilisateur;
import com.studhub.backend.utilisateur.UtilisateurRepository;

@ExtendWith(MockitoExtension.class)
@DisplayName("AuthService — connexion, vérification BCrypt et protection contre l'énumération")
class AuthServiceTest {

    @Mock private UtilisateurRepository utilisateurRepo;
    @Mock private PasswordEncoder encoder;
    @Mock private JwtService jwtService;

    @InjectMocks
    private AuthService service;

    @Test
    @DisplayName("connecter : identifiants valides renvoient un JWT et les infos utilisateur")
    void connecterSucces() {
        Utilisateur u = new Utilisateur(21001, "Dupont", "Alice", "$2a$10$hash", "21001@ecam.be", 5);
        when(utilisateurRepo.trouverParEmail("21001@ecam.be")).thenReturn(Optional.of(u));
        when(encoder.matches("StudHub2026!", "$2a$10$hash")).thenReturn(true);
        when(jwtService.generer(21001)).thenReturn("jwt-valide");

        ConnexionResponse res = service.connecter(new ConnexionRequest("21001@ecam.be", "StudHub2026!"));

        assertThat(res.token()).isEqualTo("jwt-valide");
        assertThat(res.matricule()).isEqualTo(21001);
        assertThat(res.nom()).isEqualTo("Dupont");
        assertThat(res.prenom()).isEqualTo("Alice");
    }

    @Test
    @DisplayName("connecter : email inconnu et mauvais mot de passe renvoient le même 401 générique sans JWT")
    void connecterRefuseEtEviteEnumeration() {
        Utilisateur u = new Utilisateur(21001, "Dupont", "Alice", "$2a$10$hash", "21001@ecam.be", 5);
        when(utilisateurRepo.trouverParEmail("inconnu@ecam.be")).thenReturn(Optional.empty());
        when(utilisateurRepo.trouverParEmail("21001@ecam.be")).thenReturn(Optional.of(u));
        when(encoder.matches("mauvais", "$2a$10$hash")).thenReturn(false);

        assertThatThrownBy(() -> service.connecter(new ConnexionRequest("inconnu@ecam.be", "nimporte")))
            .isInstanceOf(ResponseStatusException.class)
            .satisfies(ex -> {
                ResponseStatusException rse = (ResponseStatusException) ex;
                assertThat(rse.getStatusCode()).isEqualTo(HttpStatus.UNAUTHORIZED);
                assertThat(rse.getReason()).isEqualTo("Email ou mot de passe incorrect");
            });

        assertThatThrownBy(() -> service.connecter(new ConnexionRequest("21001@ecam.be", "mauvais")))
            .isInstanceOf(ResponseStatusException.class)
            .satisfies(ex -> {
                ResponseStatusException rse = (ResponseStatusException) ex;
                assertThat(rse.getStatusCode()).isEqualTo(HttpStatus.UNAUTHORIZED);
                assertThat(rse.getReason()).isEqualTo("Email ou mot de passe incorrect");
            });

        verify(jwtService, never()).generer(anyInt());
    }
}
