package com.studhub.backend.trade;

import java.util.List;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/marketplace")
public class MarketplaceController {

    private final OffreRepository offreRepo;
    private final TransactionRepository transactionRepo;
    private final MarketplaceService service;

    public MarketplaceController(OffreRepository offreRepo, TransactionRepository transactionRepo,
                                 MarketplaceService service) {
        this.offreRepo = offreRepo;
        this.transactionRepo = transactionRepo;
        this.service = service;
    }

    @GetMapping("/offres")
    public List<Offre> lister() { return offreRepo.listerDisponibles(); }

    @GetMapping("/offres/{id}")
    public Offre lire(@PathVariable int id) {
        return offreRepo.trouverParId(id)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Offre introuvable"));
    }

    @PostMapping("/offres")
    @ResponseStatus(HttpStatus.CREATED)
    public int publier(@RequestBody OffreRequest o) {
        if (o.prix() <= 0) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Le prix doit être positif");
        }
        return offreRepo.creer(o);
    }

    @PostMapping("/offres/{id}/acheter")
    public int acheter(@PathVariable int id, @RequestParam int matricule) {
        return service.acheter(matricule, id);
    }

    @GetMapping("/achats")
    public List<TransactionMarketplace> achats(@RequestParam int matricule) {
        return transactionRepo.listerParAcheteur(matricule);
    }
}