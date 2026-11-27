package com.studhub.backend.utilisateur;

import java.math.BigDecimal;

public record Portefeuille(
    int idPortefeuille,
    BigDecimal nbrDeToken
) {}