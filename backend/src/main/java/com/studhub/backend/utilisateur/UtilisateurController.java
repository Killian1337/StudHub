package com.studhub.backend.utilisateur;

import org.springframework.http.HttpStatus;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;

import com.studhub.backend.economy.TokenService;

@RestController
@RequestMapping("/api/utilisateurs")
public class UtilisateurController {

    private final PasswordEncoder encoder;
    private final UtilisateurRepository utilisateurRepo;
    private final PortefeuilleRepository portefeuilleRepo;
    private final TokenService tokenService;

    public UtilisateurController(UtilisateurRepository utilisateurRepo,
                                 PortefeuilleRepository portefeuilleRepo,
                                 TokenService tokenService,
                                 PasswordEncoder encoder) {
        this.utilisateurRepo = utilisateurRepo;
        this.portefeuilleRepo = portefeuilleRepo;
        this.tokenService = tokenService;
        this.encoder = encoder;
    }

    @PostMapping("/inscription")
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    public Utilisateur inscription(@RequestBody Utilisateur u) {
        if (utilisateurRepo.existeParEmail(u.adresseMailEcam())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Email déjà utilisé");
        }
        if (utilisateurRepo.trouverParMatricule(u.idMatriculeEcam()).isPresent()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Matricule déjà utilisé");
        }

        int idPortefeuille = portefeuilleRepo.creer(0);
        tokenService.creer(idPortefeuille, 20, "DOTATION_INITIALE");

        Utilisateur aCreer = new Utilisateur(
        u.idMatriculeEcam(), u.nom(), u.prenom(),
        encoder.encode(u.motDePasse()),      // <- le hash au lieu du mot de passe en clair
        u.adresseMailEcam(), idPortefeuille);
        utilisateurRepo.creer(aCreer);
        return aCreer;
    }

    @GetMapping("/moi")
    public Utilisateur moi(@AuthenticationPrincipal Jwt jwt) {
    int matricule = Integer.parseInt(jwt.getSubject());
    return utilisateurRepo.trouverParMatricule(matricule).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Utilisateur introuvable"));
}
}