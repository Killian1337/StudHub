package com.studhub.backend.forum;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record PostRequest(
    @NotBlank @Size(max = 150) String titre,
    @NotBlank @Size(max = 5000) String descriptionPoste
) {}