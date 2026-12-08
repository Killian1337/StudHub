package com.studhub.backend.marketplace;

import java.util.List;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

@Repository
public class TransactionRepository {

    private final JdbcTemplate jdbc;

    public TransactionRepository(JdbcTemplate jdbc) { this.jdbc = jdbc; }

    public int enregistrer(int idOffre, int matriculeAcheteur, int montant, String statut) {
        return jdbc.queryForObject(
            "INSERT INTO \"Enregistrement_marketplace\" (date_transaction, montant, statut, id_offre, id_matricule_ecam) " +
            "VALUES (now(), ?, ?, ?, ?) RETURNING id_transaction",
            Integer.class, montant, statut, idOffre, matriculeAcheteur);
    }

    public List<TransactionMarketplace> listerParAcheteur(int matricule) {
        return jdbc.query(
            "SELECT * FROM \"Enregistrement_marketplace\" WHERE id_matricule_ecam = ? ORDER BY date_transaction DESC",
            (rs, n) -> new TransactionMarketplace(
                rs.getInt("id_transaction"),
                rs.getTimestamp("date_transaction").toLocalDateTime(),
                rs.getInt("montant"),
                rs.getString("statut"),
                rs.getInt("id_offre"),
                rs.getInt("id_matricule_ecam")),
            matricule);
    }
}