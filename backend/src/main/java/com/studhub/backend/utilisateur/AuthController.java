package com.studhub.backend.utilisateur;

import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import com.studhub.backend.config.JwtService;

@RestController
@RequestMapping("/api/utilisateurs")
public class AuthController {

    public record ConnexionRequest(String email, String motDePasse) {}
    public record ConnexionResponse(String token, int matricule, String nom, String prenom) {}

    private final UtilisateurRepository repo;
    private final PasswordEncoder encoder;
    private final JwtService jwtService;

    public AuthController(UtilisateurRepository repo, PasswordEncoder encoder, JwtService jwtService) {
        this.repo = repo;
        this.encoder = encoder;
        this.jwtService = jwtService;
    }

    @PostMapping("/connexion")
    public ConnexionResponse connexion(@RequestBody ConnexionRequest req) {
        Utilisateur u = repo.trouverParEmail(req.email())
            .filter(x -> encoder.matches(req.motDePasse(), x.motDePasse()))
            .orElseThrow(() -> new ResponseStatusException(
                HttpStatus.UNAUTHORIZED, "Email ou mot de passe incorrect"));
        return new ConnexionResponse(
            jwtService.generer(u.idMatriculeEcam()), u.idMatriculeEcam(), u.nom(), u.prenom());
    }
}