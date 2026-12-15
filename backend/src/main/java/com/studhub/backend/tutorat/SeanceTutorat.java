package com.studhub.backend.tutorat;

import java.time.LocalDateTime;

public record SeanceTutorat(
    int idSeance,
    String description,
    int prixSeance,
    String statutSeance,
    LocalDateTime dateHeure,
    int dureeSeance,
    int idMatiere,
    int idTuteur,
    Integer idEtudiant,
    String tuteurNomAffiche,
    String etudiantNomAffiche,
    Double noteTuteur,
    int nbAvisTuteur,
    Integer noteDonnee,
    String commentaireDonne
) {}