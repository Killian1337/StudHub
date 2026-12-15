package com.studhub.backend.auth;

public record ConnexionResponse(String token, int matricule, String nom, String prenom) {}
