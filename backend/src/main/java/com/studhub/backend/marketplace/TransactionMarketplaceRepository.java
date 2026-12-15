package com.studhub.backend.marketplace;

import java.sql.Array;
import java.util.List;
import java.util.Optional;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.stereotype.Repository;

import com.studhub.backend.utilisateur.Utilisateur;

@Repository
public class TransactionMarketplaceRepository {

    private static final String SELECT_TX =
        "SELECT t.id_transaction, t.date_transaction, t.montant, t.statut, t.id_offre, " +
        "t.id_matricule_ecam, t.valide_acheteur, t.valide_vendeur, " +
        "a.note AS note_donnee, a.commentaire AS commentaire_donne, " +
        "o.id_matricule_ecam AS id_vendeur, o.titre AS titre_offre, o.images AS images_offre, " +
        "ua.prenom AS acheteur_prenom, ua.nom AS acheteur_nom, " +
        "uv.prenom AS vendeur_prenom, uv.nom AS vendeur_nom " +
        "FROM \"Enregistrement_marketplace\" t " +
        "JOIN \"Offres_marketplace\" o ON o.id_offre = t.id_offre " +
        "JOIN \"Utilisateur\" ua ON ua.id_matricule_ecam = t.id_matricule_ecam " +
        "JOIN \"Utilisateur\" uv ON uv.id_matricule_ecam = o.id_matricule_ecam " +
        "LEFT JOIN \"Avis_marketplace\" a ON a.id_transaction = t.id_transaction ";

    private static final RowMapper<TransactionMarketplace> MAPPER = (rs, n) -> {
        String premiereImage = null;
        Array sqlArray = rs.getArray("images_offre");
        if (sqlArray != null) {
            Object raw = sqlArray.getArray();
            if (raw instanceof String[] arr && arr.length > 0) {
                premiereImage = arr[0];
            }
        }
        int idAcheteur = rs.getInt("id_matricule_ecam");
        int idVendeur = rs.getInt("id_vendeur");
        return new TransactionMarketplace(
            rs.getInt("id_transaction"),
            rs.getTimestamp("date_transaction").toLocalDateTime(),
            rs.getInt("montant"),
            rs.getString("statut"),
            rs.getInt("id_offre"),
            idAcheteur,
            (Integer) rs.getObject("note_donnee"),
            rs.getString("commentaire_donne"),
            rs.getBoolean("valide_acheteur"),
            rs.getBoolean("valide_vendeur"),
            idVendeur,
            rs.getString("titre_offre"),
            premiereImage,
            Utilisateur.nomAffiche(
                rs.getString("acheteur_prenom"), rs.getString("acheteur_nom"), idAcheteur),
            Utilisateur.nomAffiche(
                rs.getString("vendeur_prenom"), rs.getString("vendeur_nom"), idVendeur));
    };

    private final JdbcTemplate jdbc;

    public TransactionMarketplaceRepository(JdbcTemplate jdbc) { this.jdbc = jdbc; }

    public int enregistrer(int idOffre, int matriculeAcheteur, int montant, String statut) {
        return jdbc.queryForObject(
            "INSERT INTO \"Enregistrement_marketplace\" " +
            "(date_transaction, montant, statut, id_offre, id_matricule_ecam, valide_acheteur, valide_vendeur) " +
            "VALUES (now(), ?, ?, ?, ?, false, false) RETURNING id_transaction",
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

    public List<TransactionMarketplace> listerParVendeur(int matricule) {
        return jdbc.query(
            SELECT_TX + "WHERE o.id_matricule_ecam = ? ORDER BY t.date_transaction DESC",
            MAPPER, matricule);
    }

    /** Enregistre la confirmation de l'acheteur. Renvoie false si déjà validée ou plus en séquestre. */
    public boolean marquerValideAcheteur(int idTransaction) {
        return jdbc.update(
            "UPDATE \"Enregistrement_marketplace\" SET valide_acheteur = true " +
            "WHERE id_transaction = ? AND statut = 'EN_SEQUESTRE' AND valide_acheteur = false",
            idTransaction) == 1;
    }

    /** Enregistre la confirmation du vendeur. Renvoie false si déjà validée ou plus en séquestre. */
    public boolean marquerValideVendeur(int idTransaction) {
        return jdbc.update(
            "UPDATE \"Enregistrement_marketplace\" SET valide_vendeur = true " +
            "WHERE id_transaction = ? AND statut = 'EN_SEQUESTRE' AND valide_vendeur = false",
            idTransaction) == 1;
    }

    /**
     * Passe atomiquement la transaction en VALIDE uniquement lorsque les deux parties ont confirmé.
     * Un seul thread peut gagner cette transition en cas de clics simultanés.
     */
    public boolean finaliserSiDoubleValidation(int idTransaction) {
        return jdbc.update(
            "UPDATE \"Enregistrement_marketplace\" SET statut = 'VALIDE' " +
            "WHERE id_transaction = ? AND statut = 'EN_SEQUESTRE' " +
            "AND valide_acheteur = true AND valide_vendeur = true",
            idTransaction) == 1;
    }

    /** Annule atomiquement une transaction encore en séquestre. */
    public boolean annulerSiEnSequestre(int idTransaction) {
        return jdbc.update(
            "UPDATE \"Enregistrement_marketplace\" SET statut = 'ANNULEE' " +
            "WHERE id_transaction = ? AND statut = 'EN_SEQUESTRE'",
            idTransaction) == 1;
    }
}
