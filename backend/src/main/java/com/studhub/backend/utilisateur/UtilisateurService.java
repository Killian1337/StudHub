package com.studhub.backend.utilisateur;

import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import com.studhub.backend.economy.PortefeuilleRepository;
import com.studhub.backend.economy.TokenService;

@Service
public class UtilisateurService {

    private static final int DOTATION_INITIALE = 20;

    private final UtilisateurRepository utilisateurRepo;
    private final PortefeuilleRepository portefeuilleRepo;
    private final TokenService tokenService;
    private final PasswordEncoder encoder;

    public UtilisateurService(UtilisateurRepository utilisateurRepo,
                              PortefeuilleRepository portefeuilleRepo,
                              TokenService tokenService,
                              PasswordEncoder encoder) {
        this.utilisateurRepo = utilisateurRepo;
        this.portefeuilleRepo = portefeuilleRepo;
        this.tokenService = tokenService;
        this.encoder = encoder;
    }

    @Transactional
    public Utilisateur inscrire(Utilisateur u) {
        if (utilisateurRepo.existeParEmail(u.adresseMailEcam())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Email déjà utilisé");
        }
        if (utilisateurRepo.trouverParMatricule(u.idMatriculeEcam()).isPresent()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Matricule déjà utilisé");
        }

        int idPortefeuille = portefeuilleRepo.creer(0);
        tokenService.creer(idPortefeuille, DOTATION_INITIALE, "DOTATION_INITIALE");

        Utilisateur aCreer = new Utilisateur(
            u.idMatriculeEcam(), u.nom(), u.prenom(),
            encoder.encode(u.motDePasse()),
            u.adresseMailEcam(), idPortefeuille);
        utilisateurRepo.creer(aCreer);
        return aCreer;
    }

    public Utilisateur trouverParMatricule(int matricule) {
        return utilisateurRepo.trouverParMatricule(matricule)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Utilisateur introuvable"));
    }
}
