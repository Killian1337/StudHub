package com.studhub.backend.utilisateur;

import java.math.BigDecimal;
import java.util.Optional;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.stereotype.Repository;

@Repository
public class PortefeuilleRepository {

    private final JdbcTemplate jdbc;

    public PortefeuilleRepository(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    private static final RowMapper<Portefeuille> MAPPER = (rs, n) -> new Portefeuille(
        rs.getInt("id_portefeuille"),
        rs.getBigDecimal("nbr_de_token"));

    // ---------- CRÉER ----------
    // Crée un portefeuille et renvoie l'identifiant généré par la base
    public int creer(BigDecimal soldeInitial) {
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
    public boolean debiter(int id, BigDecimal montant) {
        return jdbc.update(
            "UPDATE \"Portefeuille\" SET nbr_de_token = nbr_de_token - ? " +
            "WHERE id_portefeuille = ? AND nbr_de_token >= ?",
            montant, id, montant) == 1;
    }

    // Ajoute des tokens
    public void crediter(int id, BigDecimal montant) {
        jdbc.update(
            "UPDATE \"Portefeuille\" SET nbr_de_token = nbr_de_token + ? " +
            "WHERE id_portefeuille = ?",
            montant, id);
    }
}