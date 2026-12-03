package com.studhub.backend.cours;

import java.time.LocalDate;

public record Cours(
    int idCours,
    String titre,
    String description,
    String cheminFichier,
    String nomOriginal,
    LocalDate dateDepot,
    int prix,
    String statutCours,
    int idMatiere,
    int idMatriculeEcam
) {}