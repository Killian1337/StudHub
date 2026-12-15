package com.studhub.backend.marketplace;

import java.time.LocalDateTime;

public record TransactionMarketplace(
    int idTransaction,
    LocalDateTime dateTransaction,
    int montant,
    String statut,
    int idOffre,
    int idMatriculeEcam,
    Integer noteDonnee,
    String commentaireDonne,
    boolean valideAcheteur,
    boolean valideVendeur,
    int idVendeur,
    String titreOffre,
    String imageOffre,
    String acheteurNomAffiche,
    String vendeurNomAffiche
) {}