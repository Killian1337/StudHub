package com.studhub.backend.utilisateur;

public record Utilisateur(
    int idMatriculeEcam,
    String nom,
    String prenom,
    String motDePasse,
    String adresseMailEcam,
    int idPortefeuille
) {}