package com.studhub.backend.utilisateur;

import java.math.BigDecimal;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/utilisateurs")
public class UtilisateurController {

    private static final Pattern ECAM_EMAIL_PATTERN = Pattern.compile("^(\\d+)@ecam\\.be$", Pattern.CASE_INSENSITIVE);

    private final BCryptPasswordEncoder encoder = new BCryptPasswordEncoder();
    private final UtilisateurRepository utilisateurRepo;
    private final PortefeuilleRepository portefeuilleRepo;

    public UtilisateurController(UtilisateurRepository utilisateurRepo,
                                 PortefeuilleRepository portefeuilleRepo) {
        this.utilisateurRepo = utilisateurRepo;
        this.portefeuilleRepo = portefeuilleRepo;
    }

    public record InscriptionRequest(
        String nom,
        String prenom,
        String adresseMailEcam,
        String motDePasse
    ) {}

    public record ConnexionRequest(
        String adresseMailEcam,
        String motDePasse
    ) {}

    public record UtilisateurResponse(
        int idMatriculeEcam,
        String nom,
        String prenom,
        String adresseMailEcam,
        int idPortefeuille,
        BigDecimal solde
    ) {}

    @PostMapping("/inscription")
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    public UtilisateurResponse inscription(@RequestBody InscriptionRequest req) {
        String email = req.adresseMailEcam() == null ? "" : req.adresseMailEcam().trim().toLowerCase();
        Matcher matcher = ECAM_EMAIL_PATTERN.matcher(email);
        if (!matcher.matches()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Adresse e-mail ECAM invalide (matricule@ecam.be)");
        }

        int matricule = Integer.parseInt(matcher.group(1));

        if (utilisateurRepo.existeParEmail(email) || utilisateurRepo.trouverParMatricule(matricule).isPresent()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Un compte existe déjà pour ce matricule");
        }

        BigDecimal dotationInitiale = new BigDecimal("20.00");
        int idPortefeuille = portefeuilleRepo.creer(dotationInitiale);

        Utilisateur aCreer = new Utilisateur(
            matricule,
            req.nom().trim(),
            req.prenom().trim(),
            encoder.encode(req.motDePasse()),
            email,
            idPortefeuille
        );
        utilisateurRepo.creer(aCreer);

        return new UtilisateurResponse(
            aCreer.idMatriculeEcam(), aCreer.nom(), aCreer.prenom(),
            aCreer.adresseMailEcam(), idPortefeuille, dotationInitiale
        );
    }

    @PostMapping("/connexion")
    public UtilisateurResponse connexion(@RequestBody ConnexionRequest req) {
        String email = req.adresseMailEcam() == null ? "" : req.adresseMailEcam().trim().toLowerCase();
        Utilisateur u = utilisateurRepo.trouverParEmail(email)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Identifiants incorrects"));

        if (!encoder.matches(req.motDePasse(), u.motDePasse())) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Identifiants incorrects");
        }

        BigDecimal solde = portefeuilleRepo.trouverParId(u.idPortefeuille())
            .map(Portefeuille::nbrDeToken)
            .orElse(BigDecimal.ZERO);

        return new UtilisateurResponse(
            u.idMatriculeEcam(), u.nom(), u.prenom(),
            u.adresseMailEcam(), u.idPortefeuille(), solde
        );
    }

    @GetMapping("/{matricule}")
    public Utilisateur lire(@PathVariable int matricule) {
        return utilisateurRepo.trouverParMatricule(matricule)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Utilisateur introuvable"));
    }
}