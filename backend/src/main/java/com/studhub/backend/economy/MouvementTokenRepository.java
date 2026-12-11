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

    /** Ajoute une ligne au registre. Le registre ne se modifie jamais : on n'y fait que des INSERT. */
    public void enregistrer(int montant, String motif, int idEmetteur, int idDestinataire,
                            Integer idSeance, Integer idTransaction) {
        jdbc.update(
            "INSERT INTO \"Mouvement_token\" (montant, motif, date_mouvement, statut, " +
            "id_portefeuille_emetteur, id_portefeuille_destinataire, id_seance, id_transaction) " +
            "VALUES (?, ?, now(), 'VALIDE', ?, ?, ?, ?)",
            montant, motif, idEmetteur, idDestinataire, idSeance, idTransaction);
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

    /** Tokens encore détenus par le séquestre pour une séance (entrées moins sorties). */
    public int montantEnSequestre(int idSeance, int idPortefeuilleSequestre) {
        Integer n = jdbc.queryForObject(
            "SELECT COALESCE(SUM(CASE WHEN id_portefeuille_destinataire = ? THEN montant " +
            "WHEN id_portefeuille_emetteur = ? THEN -montant ELSE 0 END), 0) " +
            "FROM \"Mouvement_token\" WHERE id_seance = ?",
            Integer.class, idPortefeuilleSequestre, idPortefeuilleSequestre, idSeance);
        return n == null ? 0 : n;
    }

    /** Tokens encore détenus par le séquestre pour une transaction marketplace (entrées moins sorties). */
    public int montantEnSequestreMarketplace(int idTransaction, int idPortefeuilleSequestre) {
        Integer n = jdbc.queryForObject(
            "SELECT COALESCE(SUM(CASE WHEN id_portefeuille_destinataire = ? THEN montant " +
            "WHEN id_portefeuille_emetteur = ? THEN -montant ELSE 0 END), 0) " +
            "FROM \"Mouvement_token\" WHERE id_transaction = ?",
            Integer.class, idPortefeuilleSequestre, idPortefeuilleSequestre, idTransaction);
        return n == null ? 0 : n;
    }

    /** Total créé à l'origine (GENESIS). */
    public long reserveInitiale() {
        return jdbc.queryForObject(
            "SELECT COALESCE(SUM(montant), 0) FROM \"Mouvement_token\" WHERE motif = 'GENESIS'",
            Long.class);
    }

    /** Nombre de portefeuilles dont le solde ne correspond pas à la somme de leurs mouvements. */
    public long portefeuillesIncoherents() {
        return jdbc.queryForObject(
            "SELECT COUNT(*) FROM \"Portefeuille\" p WHERE p.nbr_de_token <> " +
            "COALESCE((SELECT SUM(montant) FROM \"Mouvement_token\" WHERE id_portefeuille_destinataire = p.id_portefeuille), 0) - " +
            "COALESCE((SELECT SUM(montant) FROM \"Mouvement_token\" WHERE id_portefeuille_emetteur = p.id_portefeuille), 0)",
            Long.class);
    }
}