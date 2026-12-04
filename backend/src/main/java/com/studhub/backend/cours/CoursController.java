package com.studhub.backend.cours;

import java.util.List;

import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api")
public class CoursController {

    private final CoursRepository coursRepo;
    private final MatiereRepository matiereRepo;
    private final CoursService coursService;

    public CoursController(CoursRepository coursRepo, MatiereRepository matiereRepo,
                           CoursService coursService) {
        this.coursRepo = coursRepo;
        this.matiereRepo = matiereRepo;
        this.coursService = coursService;
    }

    @GetMapping("/matieres")
    public List<Matiere> matieres() { return matiereRepo.lister(); }

    @PostMapping("/matieres")
    @ResponseStatus(HttpStatus.CREATED)
    public int creerMatiere(@RequestBody Matiere m) { return matiereRepo.creer(m.nomMatiere()); }

    @GetMapping("/cours")
    public List<Cours> lister() { return coursRepo.listerValides(); }

    @GetMapping("/cours/{id}")
    public Cours lire(@PathVariable int id) {
        return coursRepo.trouverParId(id)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Cours introuvable"));
    }

    @PostMapping("/cours")
    @ResponseStatus(HttpStatus.CREATED)
    public int deposer(@RequestBody Cours c, @AuthenticationPrincipal Jwt jwt) {
        int matricule = Integer.parseInt(jwt.getSubject());
        return coursRepo.creer(new Cours(0, c.titre(), c.description(), c.cheminFichier(),
            c.nomOriginal(), null, c.prix(), "VALIDE", c.idMatiere(), matricule));
    }

    @PostMapping("/cours/{id}/acheter")
    public String acheter(@PathVariable int id, @AuthenticationPrincipal Jwt jwt) {
        coursService.acheter(Integer.parseInt(jwt.getSubject()), id);
        return "Accès acquis";
    }
}