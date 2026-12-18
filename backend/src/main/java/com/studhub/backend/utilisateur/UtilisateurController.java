package com.studhub.backend.utilisateur;

import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/utilisateurs")
public class UtilisateurController {

    private final UtilisateurService utilisateurService;

    public UtilisateurController(UtilisateurService utilisateurService) {
        this.utilisateurService = utilisateurService;
    }

    @PostMapping("/inscription")
    @ResponseStatus(HttpStatus.CREATED)
    public Utilisateur inscription(@RequestBody Utilisateur u) {
        return utilisateurService.inscrire(u);
    }

    @GetMapping("/moi")
    public Utilisateur moi(@AuthenticationPrincipal Jwt jwt) {
        int matricule = Integer.parseInt(jwt.getSubject());
        return utilisateurService.trouverParMatricule(matricule);
    }
}
