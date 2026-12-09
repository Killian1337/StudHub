package com.studhub.backend.cours;

import java.util.List;

import org.springframework.core.io.Resource;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api")
public class CoursController {

    private final CoursRepository coursRepo;
    private final MatiereRepository matiereRepo;
    private final CoursService coursService;
    private final StockageService stockageService;

    public CoursController(CoursRepository coursRepo, MatiereRepository matiereRepo,
                           CoursService coursService, StockageService stockageService) {
        this.coursRepo = coursRepo;
        this.matiereRepo = matiereRepo;
        this.coursService = coursService;
        this.stockageService = stockageService;
    }

    @GetMapping("/matieres")
    public List<Matiere> matieres() { return matiereRepo.lister(); }

    @PostMapping("/matieres")
    @ResponseStatus(HttpStatus.CREATED)
    public int creerMatiere(@RequestBody Matiere m) { return matiereRepo.creer(m.nomMatiere()); }

    @GetMapping("/cours")
    public List<CoursResponse> lister() {
        return coursRepo.listerValides().stream().map(CoursResponse::de).toList();
    }

    @GetMapping("/cours/{id}")
    public CoursResponse lire(@PathVariable int id) {
        return coursRepo.trouverParId(id)
            .map(CoursResponse::de)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Cours introuvable"));
    }

    @PostMapping(value = "/cours", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @ResponseStatus(HttpStatus.CREATED)
    public int deposer(@AuthenticationPrincipal Jwt jwt,
                       @RequestParam String titre,
                       @RequestParam(required = false) String description,
                       @RequestParam int prix,
                       @RequestParam int idMatiere,
                       @RequestParam("fichier") MultipartFile fichier) {
        int matricule = Integer.parseInt(jwt.getSubject());
        return coursService.publier(matricule, titre, description, prix, idMatiere, fichier);
    }

    @GetMapping("/cours/{id}/fichier")
    public ResponseEntity<Resource> telecharger(@PathVariable int id,
                                                @AuthenticationPrincipal Jwt jwt) {
        int matricule = Integer.parseInt(jwt.getSubject());
        Cours cours = coursService.autoriserTelechargement(id, matricule);
        Resource fichier = stockageService.charger(cours.cheminFichier());
        return ResponseEntity.ok()
            .contentType(MediaType.APPLICATION_PDF)
            .header(HttpHeaders.CONTENT_DISPOSITION,
                ContentDisposition.attachment().filename(cours.nomOriginal()).build().toString())
            .body(fichier);
    }

    @PostMapping("/cours/{id}/acheter")
    public String acheter(@PathVariable int id, @AuthenticationPrincipal Jwt jwt) {
        coursService.acheter(Integer.parseInt(jwt.getSubject()), id);
        return "Accès acquis";
    }

    @PostMapping("/cours/{id}/voter")
    public String voter(@PathVariable int id, @RequestParam boolean pour,
                        @AuthenticationPrincipal Jwt jwt) {
        return coursService.voter(Integer.parseInt(jwt.getSubject()), id, pour);
    }
}