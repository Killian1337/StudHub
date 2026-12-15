package com.studhub.backend.marketplace;

import java.time.LocalDateTime;
import java.util.List;

public record VendeurProfileResponse(
    int idMatriculeEcam,
    String nomAffiche,
    Double noteMoyenne,
    int nbAvis,
    int nbVentes,
    List<Offre> offresDisponibles,
    List<AvisPublic> avis
) {
    public record AvisPublic(
        int idTransaction,
        int note,
        String commentaire,
        LocalDateTime dateAvis,
        String acheteurNomAffiche,
        String titreOffre
    ) {}
}
