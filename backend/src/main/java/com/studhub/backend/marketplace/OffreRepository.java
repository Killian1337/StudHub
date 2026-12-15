package com.studhub.backend.marketplace;

import java.sql.Array;
import java.sql.PreparedStatement;
import java.util.Arrays;
import java.util.List;
import java.util.Optional;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.stereotype.Repository;

import com.studhub.backend.utilisateur.Utilisateur;

@Repository
public class OffreRepository {

    private static final String SELECT_OFFRE =
        "SELECT o.id_offre, o.titre, o.description, o.prix, o.disponible, o.date_publication, " +
        "o.id_matricule_ecam, o.categorie, o.etat, o.images, " +
        "u.prenom AS vendeur_prenom, u.nom AS vendeur_nom, " +
        "av.note_moyenne, COALESCE(av.nb_avis, 0) AS nb_avis " +
        "FROM \"Offres_marketplace\" o " +
        "JOIN \"Utilisateur\" u ON u.id_matricule_ecam = o.id_matricule_ecam " +
        "LEFT JOIN (" +
        "  SELECT id_vendeur, AVG(note)::double precision AS note_moyenne, COUNT(*)::int AS nb_avis " +
        "  FROM \"Avis_marketplace\" GROUP BY id_vendeur" +
        ") av ON av.id_vendeur = o.id_matricule_ecam ";

    private final JdbcTemplate jdbc;

    public OffreRepository(JdbcTemplate jdbc) { this.jdbc = jdbc; }

    private static final RowMapper<Offre> MAPPER = (rs, n) -> {
        Array sqlArray = rs.getArray("images");
        List<String> images = List.of();
        if (sqlArray != null) {
            Object raw = sqlArray.getArray();
            if (raw instanceof String[] arr) {
                images = Arrays.asList(arr);
            }
        }
        int matricule = rs.getInt("id_matricule_ecam");
        String vendeurNomAffiche = Utilisateur.nomAffiche(
            rs.getString("vendeur_prenom"),
            rs.getString("vendeur_nom"),
            matricule);

        Double noteVendeur = (Double) rs.getObject("note_moyenne");
        int nbAvisVendeur = rs.getInt("nb_avis");

        return new Offre(
            rs.getInt("id_offre"),
            rs.getString("titre"),
            rs.getString("description"),
            rs.getInt("prix"),
            rs.getBoolean("disponible"),
            rs.getTimestamp("date_publication").toLocalDateTime(),
            matricule,
            vendeurNomAffiche,
            noteVendeur,
            nbAvisVendeur,
            rs.getString("categorie"),
            rs.getString("etat"),
            images);
    };

    public int creer(int matricule, OffreRequest o) {
        return creer(matricule, o.titre(), o.description(), o.prix(), null, "Bon état", List.of());
    }

    public int creer(int matricule, String titre, String description, int prix,
                     String categorie, String etat, List<String> images) {
        List<String> listeImages = images != null ? images : List.of();
        String etatFinal = (etat == null || etat.isBlank()) ? "Bon état" : etat.trim();
        String categorieFinale = (categorie == null || categorie.isBlank()) ? null : categorie.trim();

        return jdbc.execute(
            conn -> {
                PreparedStatement ps = conn.prepareStatement(
                    "INSERT INTO \"Offres_marketplace\" " +
                    "(titre, description, prix, disponible, date_publication, id_matricule_ecam, categorie, etat, images) " +
                    "VALUES (?, ?, ?, true, now(), ?, ?, ?, ?) RETURNING id_offre");
                ps.setString(1, titre);
                ps.setString(2, description);
                ps.setInt(3, prix);
                ps.setInt(4, matricule);
                ps.setString(5, categorieFinale);
                ps.setString(6, etatFinal);
                ps.setArray(7, conn.createArrayOf("text", listeImages.toArray(String[]::new)));
                return ps;
            },
            (PreparedStatement ps) -> {
                try (var rs = ps.executeQuery()) {
                    rs.next();
                    return rs.getInt(1);
                }
            });
    }

    public List<Offre> listerDisponibles() {
        return jdbc.query(
            SELECT_OFFRE + "WHERE o.disponible = true ORDER BY o.date_publication DESC", MAPPER);
    }

    public List<Offre> listerParVendeur(int matricule) {
        return jdbc.query(
            SELECT_OFFRE + "WHERE o.id_matricule_ecam = ? ORDER BY o.date_publication DESC", MAPPER, matricule);
    }

    public List<Offre> listerDisponiblesParVendeur(int matricule) {
        return jdbc.query(
            SELECT_OFFRE + "WHERE o.id_matricule_ecam = ? AND o.disponible = true ORDER BY o.date_publication DESC",
            MAPPER, matricule);
    }

    public int compterVentesParVendeur(int matricule) {
        Integer n = jdbc.queryForObject(
            "SELECT COUNT(*) FROM \"Enregistrement_marketplace\" t " +
            "JOIN \"Offres_marketplace\" o ON o.id_offre = t.id_offre " +
            "WHERE o.id_matricule_ecam = ? AND t.statut = 'VALIDE'",
            Integer.class, matricule);
        return n == null ? 0 : n;
    }

    public Optional<Offre> trouverParId(int id) {
        return jdbc.query(SELECT_OFFRE + "WHERE o.id_offre = ?", MAPPER, id)
            .stream().findFirst();
    }

    /** Marque l'offre réservée / vendue. Renvoie false si elle n'était plus disponible. */
    public boolean marquerIndisponible(int id) {
        return jdbc.update(
            "UPDATE \"Offres_marketplace\" SET disponible = false WHERE id_offre = ? AND disponible = true",
            id) == 1;
    }

    /** Remet l'offre en ligne suite à l'annulation d'une transaction en séquestre. */
    public void marquerDisponible(int id) {
        jdbc.update("UPDATE \"Offres_marketplace\" SET disponible = true WHERE id_offre = ?", id);
    }

    /** Indique si l'offre est déjà référencée par une transaction (ex. annulée). */
    public boolean aDesTransactions(int idOffre) {
        Integer n = jdbc.queryForObject(
            "SELECT COUNT(*) FROM \"Enregistrement_marketplace\" WHERE id_offre = ?",
            Integer.class, idOffre);
        return n != null && n > 0;
    }

    /** Met à jour une offre appartenant au vendeur tant qu'elle est encore disponible. */
    public boolean modifierDisponible(int idOffre, int matriculeVendeur, String titre, String description,
                                      int prix, String categorie, String etat, List<String> images) {
        List<String> listeImages = images != null ? images : List.of();
        String etatFinal = (etat == null || etat.isBlank()) ? "Bon état" : etat.trim();
        String categorieFinale = (categorie == null || categorie.isBlank()) ? null : categorie.trim();

        int maj = jdbc.update(conn -> {
            PreparedStatement ps = conn.prepareStatement(
                "UPDATE \"Offres_marketplace\" " +
                "SET titre = ?, description = ?, prix = ?, categorie = ?, etat = ?, images = ? " +
                "WHERE id_offre = ? AND id_matricule_ecam = ? AND disponible = true");
            ps.setString(1, titre);
            ps.setString(2, description);
            ps.setInt(3, prix);
            ps.setString(4, categorieFinale);
            ps.setString(5, etatFinal);
            ps.setArray(6, conn.createArrayOf("text", listeImages.toArray(String[]::new)));
            ps.setInt(7, idOffre);
            ps.setInt(8, matriculeVendeur);
            return ps;
        });
        return maj == 1;
    }

    /** Supprime une offre uniquement si elle appartient au vendeur et n'est pas encore vendue. */
    public boolean supprimerDisponible(int idOffre, int matriculeVendeur) {
        return jdbc.update(
            "DELETE FROM \"Offres_marketplace\" WHERE id_offre = ? AND id_matricule_ecam = ? AND disponible = true",
            idOffre, matriculeVendeur) == 1;
    }
}