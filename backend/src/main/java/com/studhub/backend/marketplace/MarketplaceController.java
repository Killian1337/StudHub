package com.studhub.backend.marketplace;

import java.util.List;
import java.util.concurrent.TimeUnit;

import org.springframework.core.io.Resource;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

import com.studhub.backend.common.AvisRequest;

import jakarta.validation.Valid;

@RestController
@RequestMapping("/api/marketplace")
public class MarketplaceController {

    private final OffreRepository offreRepo;
    private final TransactionMarketplaceRepository transactionRepo;
    private final MarketplaceService service;
    private final StockageImageService stockageImage;

    public MarketplaceController(OffreRepository offreRepo, TransactionMarketplaceRepository transactionRepo,
                                 MarketplaceService service, StockageImageService stockageImage) {
        this.offreRepo = offreRepo;
        this.transactionRepo = transactionRepo;
        this.service = service;
        this.stockageImage = stockageImage;
    }

    @GetMapping("/offres")
    public List<Offre> lister() { return offreRepo.listerDisponibles(); }

    @GetMapping("/offres/{id}")
    public Offre lire(@PathVariable int id) {
        return offreRepo.trouverParId(id)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Offre introuvable"));
    }

    @GetMapping("/vendeurs/{matricule}")
    public VendeurProfilResponse profilVendeur(@PathVariable int matricule) {
        return service.profilVendeur(matricule);
    }

    @GetMapping("/images/{nom}")
    public ResponseEntity<Resource> image(@PathVariable String nom) {
        Resource ressource = stockageImage.charger(nom);
        return ResponseEntity.ok()
            .contentType(stockageImage.mediaType(nom))
            .cacheControl(CacheControl.maxAge(1, TimeUnit.DAYS).cachePublic())
            .body(ressource);
    }

    @PostMapping(value = "/offres", consumes = MediaType.APPLICATION_JSON_VALUE)
    @ResponseStatus(HttpStatus.CREATED)
    public int publierJson(@Valid @RequestBody OffreRequest o, @AuthenticationPrincipal Jwt jwt) {
        int matricule = Integer.parseInt(jwt.getSubject());
        return offreRepo.creer(matricule, o);
    }

    @PostMapping(value = "/offres", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @ResponseStatus(HttpStatus.CREATED)
    public int publierMultipart(
            @AuthenticationPrincipal Jwt jwt,
            @RequestParam String titre,
            @RequestParam(required = false) String description,
            @RequestParam int prix,
            @RequestParam(required = false, defaultValue = "Accessoires") String categorie,
            @RequestParam(required = false, defaultValue = "Bon état") String etat,
            @RequestParam(value = "images", required = false) List<MultipartFile> images) {
        return service.publierOffre(
            Integer.parseInt(jwt.getSubject()), titre, description, prix, categorie, etat, images);
    }

    @PutMapping(value = "/offres/{id}", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public Offre modifierMultipart(
            @PathVariable int id,
            @AuthenticationPrincipal Jwt jwt,
            @RequestParam String titre,
            @RequestParam(required = false) String description,
            @RequestParam int prix,
            @RequestParam(required = false, defaultValue = "Accessoires") String categorie,
            @RequestParam(required = false, defaultValue = "Bon état") String etat,
            @RequestParam(value = "ordrePhotos", required = false) List<String> ordrePhotos,
            @RequestParam(value = "images", required = false) List<MultipartFile> images) {
        return service.modifierOffre(
            Integer.parseInt(jwt.getSubject()), id, titre, description, prix,
            categorie, etat, ordrePhotos, images);
    }

    @PostMapping("/offres/{id}/acheter")
    public int acheter(@PathVariable int id, @AuthenticationPrincipal Jwt jwt) {
        return service.acheter(Integer.parseInt(jwt.getSubject()), id);
    }

    @GetMapping("/achats")
    public List<TransactionMarketplace> achats(@AuthenticationPrincipal Jwt jwt) {
        return transactionRepo.listerParAcheteur(Integer.parseInt(jwt.getSubject()));
    }

    @GetMapping("/ventes")
    public List<TransactionMarketplace> ventes(@AuthenticationPrincipal Jwt jwt) {
        return transactionRepo.listerParVendeur(Integer.parseInt(jwt.getSubject()));
    }

    @PostMapping("/transactions/{id}/valider")
    public String valider(@PathVariable int id, @AuthenticationPrincipal Jwt jwt) {
        return service.validerTransaction(Integer.parseInt(jwt.getSubject()), id);
    }

    @PostMapping("/transactions/{id}/annuler")
    public String annuler(@PathVariable int id, @AuthenticationPrincipal Jwt jwt) {
        return service.annulerTransaction(Integer.parseInt(jwt.getSubject()), id);
    }

    @GetMapping("/mes-offres")
    public List<Offre> mesOffres(@AuthenticationPrincipal Jwt jwt) {
        return offreRepo.listerParVendeur(Integer.parseInt(jwt.getSubject()));
    }

    @DeleteMapping("/offres/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void supprimer(@PathVariable int id, @AuthenticationPrincipal Jwt jwt) {
        service.supprimerOffre(Integer.parseInt(jwt.getSubject()), id);
    }

    @PostMapping("/transactions/{id}/noter")
    public String noter(@PathVariable int id, @Valid @RequestBody AvisRequest req,
                        @AuthenticationPrincipal Jwt jwt) {
        service.noterTransaction(Integer.parseInt(jwt.getSubject()), id, req.note(), req.commentaire());
        return "Avis enregistré";
    }
}