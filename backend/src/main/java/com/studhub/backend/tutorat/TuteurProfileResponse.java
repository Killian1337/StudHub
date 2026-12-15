package com.studhub.backend.tutorat;

import java.time.LocalDateTime;
import java.util.List;

public record TuteurProfileResponse(
    int idMatriculeEcam,
    String nomAffiche,
    Double noteMoyenne,
    int nbAvis,
    int nbSeancesValidees,
    List<SeanceTutorat> seancesDisponibles,
    List<AvisPublic> avis
) {
    public record AvisPublic(
        int idSeance,
        int note,
        String commentaire,
        LocalDateTime dateAvis,
        String etudiantNomAffiche,
        String nomMatiere,
        String descriptionSeance
    ) {}
}
