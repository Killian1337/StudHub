package com.studhub.backend.utilisateur;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/portefeuilles")
public class PortefeuilleController {

    private final PortefeuilleRepository repo;

    public PortefeuilleController(PortefeuilleRepository repo) {
        this.repo = repo;
    }

    @GetMapping("/{id}")
    public Portefeuille lire(@PathVariable int id) {
        return repo.trouverParId(id)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Portefeuille introuvable"));
    }
} 
    

