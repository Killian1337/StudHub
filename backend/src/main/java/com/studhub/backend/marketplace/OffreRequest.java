package com.studhub.backend.marketplace;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;

public record OffreRequest(
    @NotBlank @Size(max = 100) String titre,
    @Size(max = 1000) String description,
    @Positive int prix
) {}