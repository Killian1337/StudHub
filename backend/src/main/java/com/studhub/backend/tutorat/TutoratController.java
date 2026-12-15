package com.studhub.backend.tutorat;

import java.util.List;

import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import com.studhub.backend.common.AvisRequest;

import jakarta.validation.Valid;

@RestController
@RequestMapping("/api/tutorat")
public class TutoratController {

    private final SeanceTutoratRepository seanceRepo;
    private final TutoratService service;

    public TutoratController(SeanceTutoratRepository seanceRepo, TutoratService service) {
        this.seanceRepo = seanceRepo;
        this.service = service;
    }

    private int matricule(Jwt jwt) { return Integer.parseInt(jwt.getSubject()); }

    @GetMapping("/seances")
    public List<SeanceTutorat> lister(@RequestParam(required = false) Integer matiere) {
        return matiere == null ? seanceRepo.listerDisponibles()
                               : seanceRepo.listerDisponiblesParMatiere(matiere);
    }

    @GetMapping("/seances/{id}")
    public SeanceTutorat lire(@PathVariable int id) {
        return seanceRepo.trouverParId(id)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Séance introuvable"));
    }

    @GetMapping("/mes-seances")
    public List<SeanceTutorat> mesSeances(@AuthenticationPrincipal Jwt jwt) {
        return seanceRepo.listerParUtilisateur(matricule(jwt));
    }

    @PostMapping("/seances")
    @ResponseStatus(HttpStatus.CREATED)
    public int publier(@RequestBody SeanceRequest r, @AuthenticationPrincipal Jwt jwt) {
        return service.publier(matricule(jwt), r);
    }

    @PutMapping("/seances/{id}")
    public SeanceTutorat modifier(@PathVariable int id, @RequestBody SeanceRequest r,
                                  @AuthenticationPrincipal Jwt jwt) {
        return service.modifier(matricule(jwt), id, r);
    }

    @PostMapping("/seances/{id}/reserver")
    public String reserver(@PathVariable int id, @AuthenticationPrincipal Jwt jwt) {
        service.reserver(matricule(jwt), id);
        return "Séance réservée ! Le paiement sera versé au tuteur après validation.";
    }

    @PostMapping("/seances/{id}/terminer")
    public String terminer(@PathVariable int id, @AuthenticationPrincipal Jwt jwt) {
        service.terminer(matricule(jwt), id);
        return "Séance terminée";
    }

    @PostMapping("/seances/{id}/valider")
    public String valider(@PathVariable int id, @AuthenticationPrincipal Jwt jwt) {
        service.valider(matricule(jwt), id);
        return "Séance validée, tuteur payé";
    }

    @PostMapping("/seances/{id}/annuler")
    public String annuler(@PathVariable int id, @AuthenticationPrincipal Jwt jwt) {
        service.annuler(matricule(jwt), id);
        return "Séance annulée";
    }

    @PostMapping("/seances/{id}/noter")
    public String noter(@PathVariable int id, @Valid @RequestBody AvisRequest req,
                        @AuthenticationPrincipal Jwt jwt) {
        service.noterSeance(matricule(jwt), id, req.note(), req.commentaire());
        return "Avis enregistré";
    }

    @GetMapping("/tuteurs/{matricule}")
    public TuteurProfilResponse profilTuteur(@PathVariable int matricule) {
        return service.profilTuteur(matricule);
    }
}