package com.studhub.backend.utilisateur;

import com.fasterxml.jackson.annotation.JsonProperty;

public record Utilisateur(
    int idMatriculeEcam,
    String nom,
    String prenom,
    @JsonProperty(access = JsonProperty.Access.WRITE_ONLY) String motDePasse,
    String adresseMailEcam,
    int idPortefeuille
) {
    /** Formate l'identité publique au format "Prénom N." (sans exposer le nom complet ni l'e-mail). */
    public static String nomAffiche(String prenom, String nom, Integer matricule) {
        String p = prenom != null ? prenom.trim() : "";
        String n = nom != null ? nom.trim() : "";
        if (p.isEmpty() && n.isEmpty()) {
            return matricule != null ? "Étudiant #" + matricule : "Utilisateur";
        }
        if (n.isEmpty()) {
            return p;
        }
        String initiale = n.substring(0, 1).toUpperCase() + ".";
        return p.isEmpty() ? initiale : p + " " + initiale;
    }

    public String nomAffiche() {
        return nomAffiche(prenom, nom, idMatriculeEcam);
    }
}