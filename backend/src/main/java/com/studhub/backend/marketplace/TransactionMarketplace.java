package com.studhub.backend.trade;

import java.time.LocalDateTime;

public record TransactionMarketplace(
    int idTransaction,
    LocalDateTime dateTransaction,
    int montant,
    String statut,
    int idOffre,
    int idMatriculeEcam
) {}