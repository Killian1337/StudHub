package com.studhub.backend.marketplace;

import java.util.List;
import java.util.Optional;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.stereotype.Repository;

@Repository
public class TransactionRepository {

    private static final String SELECT_TX =
        "SELECT t.id_transaction, t.date_transaction, t.montant, t.statut, t.id_offre, t.id_matricule_ecam, " +
        "a.note AS note_donnee " +
        "FROM \"Enregistrement_marketplace\" t " +
        "LEFT JOIN \"Avis_marketplace\" a ON a.id_transaction = t.id_transaction ";

    private static final RowMapper<TransactionMarketplace> MAPPER = (rs, n) -> new TransactionMarketplace(
        rs.getInt("id_transaction"),
        rs.getTimestamp("date_transaction").toLocalDateTime(),
        rs.getInt("montant"),
        rs.getString("statut"),
        rs.getInt("id_offre"),
        rs.getInt("id_matricule_ecam"),
        (Integer) rs.getObject("note_donnee"));

    private final JdbcTemplate jdbc;

    public TransactionRepository(JdbcTemplate jdbc) { this.jdbc = jdbc; }

    public int enregistrer(int idOffre, int matriculeAcheteur, int montant, String statut) {
        return jdbc.queryForObject(
            "INSERT INTO \"Enregistrement_marketplace\" (date_transaction, montant, statut, id_offre, id_matricule_ecam) " +
            "VALUES (now(), ?, ?, ?, ?) RETURNING id_transaction",
            Integer.class, montant, statut, idOffre, matriculeAcheteur);
    }

    public Optional<TransactionMarketplace> trouverParId(int idTransaction) {
        return jdbc.query(SELECT_TX + "WHERE t.id_transaction = ?", MAPPER, idTransaction)
            .stream().findFirst();
    }

    public List<TransactionMarketplace> listerParAcheteur(int matricule) {
        return jdbc.query(
            SELECT_TX + "WHERE t.id_matricule_ecam = ? ORDER BY t.date_transaction DESC",
            MAPPER, matricule);
    }
}