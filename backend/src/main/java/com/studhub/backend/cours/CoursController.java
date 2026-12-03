package com.studhub.backend.cours;

import java.util.List;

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
    public int deposer(@RequestBody Cours c) {
        // VALIDE directement pour tester; la modération (EN_ATTENTE) viendra plus tard
        return coursRepo.creer(new Cours(0, c.titre(), c.description(), c.cheminFichier(),
            c.nomOriginal(), null, c.prix(), "VALIDE", c.idMatiere(), c.idMatriculeEcam()));
    }

    @PostMapping("/cours/{id}/acheter")
    public String acheter(@PathVariable int id, @RequestParam int matricule) {
        coursService.acheter(matricule, id);
        return "Accès acquis";
    }
}