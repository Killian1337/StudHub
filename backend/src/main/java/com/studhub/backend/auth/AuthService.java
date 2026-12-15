package com.studhub.backend.auth;

import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import com.studhub.backend.utilisateur.Utilisateur;
import com.studhub.backend.utilisateur.UtilisateurRepository;

@Service
public class AuthService {

    private final UtilisateurRepository utilisateurRepo;
    private final PasswordEncoder encoder;
    private final JwtService jwtService;

    public AuthService(UtilisateurRepository utilisateurRepo,
                       PasswordEncoder encoder,
                       JwtService jwtService) {
        this.utilisateurRepo = utilisateurRepo;
        this.encoder = encoder;
        this.jwtService = jwtService;
    }

    public ConnexionResponse connecter(ConnexionRequest req) {
        Utilisateur u = utilisateurRepo.trouverParEmail(req.email())
            .filter(x -> encoder.matches(req.motDePasse(), x.motDePasse()))
            .orElseThrow(() -> new ResponseStatusException(
                HttpStatus.UNAUTHORIZED, "Email ou mot de passe incorrect"));
        return new ConnexionResponse(
            jwtService.generer(u.idMatriculeEcam()), u.idMatriculeEcam(), u.nom(), u.prenom());
    }
}
