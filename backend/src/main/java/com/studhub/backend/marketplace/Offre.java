package com.studhub.backend.marketplace;

import java.time.LocalDateTime;
import java.util.List;

public record Offre(
    int idOffre,
    String titre,
    String description,
    int prix,
    boolean disponible,
    LocalDateTime datePublication,
    int idMatriculeEcam,
    String vendeurNomAffiche,
    Double noteVendeur,
    int nbAvisVendeur,
    String categorie,
    String etat,
    List<String> images
) {}