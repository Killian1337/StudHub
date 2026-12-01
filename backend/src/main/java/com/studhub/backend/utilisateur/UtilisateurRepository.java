package com.studhub.backend.utilisateur;

import java.util.Optional;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.stereotype.Repository;

@Repository
public class UtilisateurRepository {

    private final JdbcTemplate jdbc;

    public UtilisateurRepository(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    // Convertit une ligne SQL en objet Utilisateur (écrit une seule fois)
    private static final RowMapper<Utilisateur> MAPPER = (rs, n) -> new Utilisateur(
        rs.getInt("id_matricule_ecam"),
        rs.getString("nom"),
        rs.getString("prenom"),
        rs.getString("mot_de_passe"),
        rs.getString("adresse_mail_ecam"),
        rs.getInt("id_portefeuille"));

    // ---------- CRÉER ----------
    public void creer(Utilisateur u) {
        jdbc.update(
            "INSERT INTO \"Utilisateur\" " +
            "(id_matricule_ecam, nom, prenom, mot_de_passe, adresse_mail_ecam, id_portefeuille) " +
            "VALUES (?, ?, ?, ?, ?, ?)",
            u.idMatriculeEcam(), u.nom(), u.prenom(),
            u.motDePasse(), u.adresseMailEcam(), u.idPortefeuille());
    }

    // ---------- CHERCHER ----------
    public Optional<Utilisateur> trouverParMatricule(int matricule) {
        return jdbc.query(
            "SELECT * FROM \"Utilisateur\" WHERE id_matricule_ecam = ?",
            MAPPER, matricule).stream().findFirst();
    }

    public Optional<Utilisateur> trouverParEmail(String email) {
        return jdbc.query(
            "SELECT * FROM \"Utilisateur\" WHERE adresse_mail_ecam = ?",
            MAPPER, email).stream().findFirst();
    }

    public boolean existeParEmail(String email) {
        Integer n = jdbc.queryForObject(
            "SELECT COUNT(*) FROM \"Utilisateur\" WHERE adresse_mail_ecam = ?",
            Integer.class, email);
        return n != null && n > 0;
    }
}