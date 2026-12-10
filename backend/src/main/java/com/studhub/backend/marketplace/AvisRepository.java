package com.studhub.backend.marketplace;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

@Repository
public class AvisRepository {

    private final JdbcTemplate jdbc;

    public AvisRepository(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    /** Insère un avis unique pour une transaction. Renvoie false si la transaction a déjà été notée. */
    public boolean creer(int idTransaction, int idAcheteur, int idVendeur, int note, String commentaire) {
        return jdbc.update(
            "INSERT INTO \"Avis_marketplace\" (id_transaction, id_acheteur, id_vendeur, note, commentaire, date_avis) " +
            "VALUES (?, ?, ?, ?, ?, now()) ON CONFLICT (id_transaction) DO NOTHING",
            idTransaction, idAcheteur, idVendeur, note, commentaire) == 1;
    }
}
