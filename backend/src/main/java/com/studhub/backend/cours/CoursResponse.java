package com.studhub.backend.cours;

import java.time.LocalDate;

public record CoursResponse(
    int idCours, String titre, String description, String nomOriginal,
    LocalDate dateDepot, int prix, String statutCours, int idMatiere, int idAuteur
) {
    public static CoursResponse de(Cours c) {
        return new CoursResponse(c.idCours(), c.titre(), c.description(), c.nomOriginal(),
            c.dateDepot(), c.prix(), c.statutCours(), c.idMatiere(), c.idMatriculeEcam());
    }
}