package com.studhub.backend.economy;

import java.util.List;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

@Repository
public class MouvementTokenRepository {

    private final JdbcTemplate jdbc;

    public MouvementTokenRepository(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    public void enregistrer(int montant, String motif, String statut,
                            Integer idEmetteur, Integer idDestinataire) {
        jdbc.update(
            "INSERT INTO \"Mouvement_token\" " +
            "(montant, motif, date_mouvement, statut, id_portefeuille_emetteur, id_portefeuille_destinataire) " +
            "VALUES (?, ?, now(), ?, ?, ?)",
            montant, motif, statut, idEmetteur, idDestinataire);
    }

    public List<MouvementToken> historique(int idPortefeuille) {
        return jdbc.query(
            "SELECT * FROM \"Mouvement_token\" " +
            "WHERE id_portefeuille_emetteur = ? OR id_portefeuille_destinataire = ? " +
            "ORDER BY date_mouvement DESC",
            (rs, n) -> new MouvementToken(
                rs.getInt("id_mouvement"),
                rs.getInt("montant"),
                rs.getString("motif"),
                rs.getTimestamp("date_mouvement").toLocalDateTime(),
                rs.getString("statut"),
                (Integer) rs.getObject("id_portefeuille_emetteur"),
                (Integer) rs.getObject("id_portefeuille_destinataire")),
            idPortefeuille, idPortefeuille);
    }
}