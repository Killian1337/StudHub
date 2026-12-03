package com.studhub.backend.offre;

import java.math.BigDecimal;
import java.util.List;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/offres")
public class OffreController {

    private final OffreRepository offreRepo;

    public OffreController(OffreRepository offreRepo) {
        this.offreRepo = offreRepo;
    }

    public record CreationOffreRequest(
        String name,
        String description,
        BigDecimal price,
        Integer sellerMatricule
    ) {}

    @GetMapping
    public List<Offre> lister() {
        return offreRepo.listerDisponibles();
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public Offre publier(@RequestBody CreationOffreRequest req) {
        if (req.name() == null || req.name().isBlank() || req.price() == null || req.sellerMatricule() == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Champs obligatoires manquants");
        }
        int id = offreRepo.creer(
            req.name().trim(),
            req.description() == null ? "" : req.description().trim(),
            req.price(),
            req.sellerMatricule()
        );
        return offreRepo.listerDisponibles().stream()
            .filter(o -> o.id() == id)
            .findFirst()
            .orElseThrow();
    }
}