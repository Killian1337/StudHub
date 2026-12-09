package com.studhub.backend.utilisateur;

import com.fasterxml.jackson.annotation.JsonProperty;

public record Utilisateur(
    int idMatriculeEcam,
    String nom,
    String prenom,
    @JsonProperty(access = JsonProperty.Access.WRITE_ONLY) String motDePasse,
    String adresseMailEcam,
    int idPortefeuille
) {}