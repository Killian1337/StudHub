package com.studhub.backend.marketplace;

import java.util.List;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

import com.studhub.backend.utilisateur.Utilisateur;

@Repository
public class AvisMarketplaceRepository {

    private final JdbcTemplate jdbc;

    public AvisMarketplaceRepository(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    /** Insère un avis unique pour une transaction. Renvoie false si la transaction a déjà été notée. */
    public boolean creer(int idTransaction, int idAcheteur, int idVendeur, int note, String commentaire) {
        return jdbc.update(
            "INSERT INTO \"Avis_marketplace\" (id_transaction, id_acheteur, id_vendeur, note, commentaire, date_avis) " +
            "VALUES (?, ?, ?, ?, ?, now()) ON CONFLICT (id_transaction) DO NOTHING",
            idTransaction, idAcheteur, idVendeur, note, commentaire) == 1;
    }

    /** Liste les avis reçus par un vendeur (nom acheteur au format Prénom N.). */
    public List<VendeurProfilResponse.AvisPublic> listerParVendeur(int idVendeur) {
        return jdbc.query(
            "SELECT a.id_transaction, a.note, a.commentaire, a.date_avis, a.id_acheteur, " +
            "u.prenom AS acheteur_prenom, u.nom AS acheteur_nom, o.titre AS titre_offre " +
            "FROM \"Avis_marketplace\" a " +
            "JOIN \"Utilisateur\" u ON u.id_matricule_ecam = a.id_acheteur " +
            "JOIN \"Enregistrement_marketplace\" t ON t.id_transaction = a.id_transaction " +
            "JOIN \"Offres_marketplace\" o ON o.id_offre = t.id_offre " +
            "WHERE a.id_vendeur = ? " +
            "ORDER BY a.date_avis DESC",
            (rs, n) -> new VendeurProfilResponse.AvisPublic(
                rs.getInt("id_transaction"),
                rs.getInt("note"),
                rs.getString("commentaire"),
                rs.getTimestamp("date_avis").toLocalDateTime(),
                Utilisateur.nomAffiche(
                    rs.getString("acheteur_prenom"),
                    rs.getString("acheteur_nom"),
                    rs.getInt("id_acheteur")),
                rs.getString("titre_offre")),
            idVendeur);
    }
}
