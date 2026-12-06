package com.studhub.backend.utilisateur;

import java.util.Optional;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.stereotype.Repository;
import java.time.LocalDate;
import java.util.List;

@Repository
public class PortefeuilleRepository {

    private final JdbcTemplate jdbc;

    public PortefeuilleRepository(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    private static final RowMapper<Portefeuille> MAPPER = (rs, n) -> new Portefeuille(
        rs.getInt("id_portefeuille"),
        rs.getInt("nbr_de_token"));

    // ---------- CRÉER ----------
    // Crée un portefeuille et renvoie l'identifiant généré par la base
    public int creer(int soldeInitial) {
        return jdbc.queryForObject(
            "INSERT INTO \"Portefeuille\" (nbr_de_token, creation_portefeuille) " +
            "VALUES (?, now()) RETURNING id_portefeuille",
            Integer.class, soldeInitial);
    }

    // ---------- CHERCHER ----------
    public Optional<Portefeuille> trouverParId(int id) {
        return jdbc.query(
            "SELECT id_portefeuille, nbr_de_token FROM \"Portefeuille\" WHERE id_portefeuille = ?",
            MAPPER, id).stream().findFirst();
    }

    // ---------- MODIFIER LE SOLDE ----------
    // Retire des tokens. Renvoie false si le solde est insuffisant.
    public boolean debiter(int id, int montant) {
        return jdbc.update(
            "UPDATE \"Portefeuille\" SET nbr_de_token = nbr_de_token - ? " +
            "WHERE id_portefeuille = ? AND nbr_de_token >= ?",
            montant, id, montant) == 1;
    }

    // Ajoute des tokens
    public void crediter(int id, int montant) {
        jdbc.update(
            "UPDATE \"Portefeuille\" SET nbr_de_token = nbr_de_token + ? " +
            "WHERE id_portefeuille = ?",
            montant, id);
    }

    public List<ErosionDue> erosionsDues() {
        return jdbc.query(
            "SELECT id_portefeuille, " +
            "(COALESCE(derniere_erosion, creation_portefeuille) + INTERVAL '1 month')::date AS date_due " +
            "FROM \"Portefeuille\" " +
            "WHERE type = 'UTILISATEUR' " +
            "AND (COALESCE(derniere_erosion, creation_portefeuille) + INTERVAL '1 month')::date <= CURRENT_DATE",
            (rs, n) -> new ErosionDue(
                rs.getInt("id_portefeuille"),
                rs.getDate("date_due").toLocalDate()));
    }

    public void marquerErosion(int id, LocalDate date) {
        jdbc.update("UPDATE \"Portefeuille\" SET derniere_erosion = ? WHERE id_portefeuille = ?",
            java.sql.Date.valueOf(date), id);
    }

    /** Id du portefeuille système (BANQUE ou SEQUESTRE). */
    public int idParType(String type) {
        return jdbc.queryForObject(
            "SELECT id_portefeuille FROM \"Portefeuille\" WHERE type = ?", Integer.class, type);
    }

    public long soldeParType(String type) {
        return jdbc.queryForObject(
            "SELECT COALESCE(SUM(nbr_de_token), 0) FROM \"Portefeuille\" WHERE type = ?", Long.class, type);
    }
}