package com.studhub.backend.offre;

import java.math.BigDecimal;

public record Offre(
    int id,
    String name,
    BigDecimal price,
    String image,
    String category,
    String description,
    String seller,
    String condition,
    int sellerMatricule
) {}