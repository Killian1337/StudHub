package com.studhub.backend.marketplace;

import java.time.LocalDateTime;

public record Offre(
    int idOffre,
    String titre,
    String description,
    int prix,
    boolean disponible,
    LocalDateTime datePublication,
    int idMatriculeEcam
) {}