package com.studhub.backend.tutorat;

import java.sql.Timestamp;
import java.util.List;
import java.util.Optional;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.stereotype.Repository;

import com.studhub.backend.utilisateur.Utilisateur;

@Repository
public class SeanceTutoratRepository {

    private static final String SELECT_SEANCE =
        "SELECT s.id_seance, s.description, s.prix_seance, s.statut_seance, " +
        "s.date_heure, s.duree_seance, s.id_matiere, s.id_tuteur, s.id_etudiant, " +
        "ut.prenom AS tuteur_prenom, ut.nom AS tuteur_nom, " +
        "ue.prenom AS etudiant_prenom, ue.nom AS etudiant_nom, " +
        "av.note_moyenne, COALESCE(av.nb_avis, 0) AS nb_avis, " +
        "a.note AS note_donnee, a.commentaire AS commentaire_donne " +
        "FROM \"Seance_tutorat\" s " +
        "JOIN \"Utilisateur\" ut ON ut.id_matricule_ecam = s.id_tuteur " +
        "LEFT JOIN \"Utilisateur\" ue ON ue.id_matricule_ecam = s.id_etudiant " +
        "LEFT JOIN \"Avis_tutorat\" a ON a.id_seance = s.id_seance " +
        "LEFT JOIN (" +
        "  SELECT id_tuteur, AVG(note)::double precision AS note_moyenne, COUNT(*)::int AS nb_avis " +
        "  FROM \"Avis_tutorat\" GROUP BY id_tuteur" +
        ") av ON av.id_tuteur = s.id_tuteur ";

    private final JdbcTemplate jdbc;

    public SeanceTutoratRepository(JdbcTemplate jdbc) { this.jdbc = jdbc; }

    private static final RowMapper<SeanceTutorat> MAPPER = (rs, n) -> {
        int idTuteur = rs.getInt("id_tuteur");
        Integer idEtudiant = (Integer) rs.getObject("id_etudiant");
        String tuteurNom = Utilisateur.nomAffiche(
            rs.getString("tuteur_prenom"), rs.getString("tuteur_nom"), idTuteur);
        String etudiantNom = idEtudiant == null
            ? null
            : Utilisateur.nomAffiche(
                rs.getString("etudiant_prenom"), rs.getString("etudiant_nom"), idEtudiant);
        return new SeanceTutorat(
            rs.getInt("id_seance"),
            rs.getString("description"),
            rs.getInt("prix_seance"),
            rs.getString("statut_seance"),
            rs.getTimestamp("date_heure").toLocalDateTime(),
            rs.getInt("duree_seance"),
            rs.getInt("id_matiere"),
            idTuteur,
            idEtudiant,
            tuteurNom,
            etudiantNom,
            (Double) rs.getObject("note_moyenne"),
            rs.getInt("nb_avis"),
            (Integer) rs.getObject("note_donnee"),
            rs.getString("commentaire_donne"));
    };

    public int creer(SeanceRequest r, int matriculeTuteur) {
        return jdbc.queryForObject(
            "INSERT INTO \"Seance_tutorat\" (description, prix_seance, statut_seance, date_heure, " +
            "duree_seance, id_matiere, id_tuteur) VALUES (?, ?, 'DISPONIBLE', ?, ?, ?, ?) RETURNING id_seance",
            Integer.class, r.description(), r.prixSeance(), Timestamp.valueOf(r.dateHeure()),
            r.dureeSeance(), r.idMatiere(), matriculeTuteur);
    }

    public List<SeanceTutorat> listerDisponibles() {
        return jdbc.query(
            SELECT_SEANCE + "WHERE s.statut_seance = 'DISPONIBLE' AND s.date_heure > now() " +
            "ORDER BY s.date_heure", MAPPER);
    }

    public List<SeanceTutorat> listerDisponiblesParMatiere(int idMatiere) {
        return jdbc.query(
            SELECT_SEANCE + "WHERE s.statut_seance = 'DISPONIBLE' AND s.date_heure > now() " +
            "AND s.id_matiere = ? ORDER BY s.date_heure", MAPPER, idMatiere);
    }

    public List<SeanceTutorat> listerParUtilisateur(int matricule) {
        return jdbc.query(
            SELECT_SEANCE + "WHERE s.id_tuteur = ? OR s.id_etudiant = ? ORDER BY s.date_heure DESC",
            MAPPER, matricule, matricule);
    }

    public List<SeanceTutorat> listerDisponiblesParTuteur(int matriculeTuteur) {
        return jdbc.query(
            SELECT_SEANCE + "WHERE s.id_tuteur = ? AND s.statut_seance = 'DISPONIBLE' AND s.date_heure > now() " +
            "ORDER BY s.date_heure",
            MAPPER, matriculeTuteur);
    }

    public int compterValideesParTuteur(int matriculeTuteur) {
        Integer n = jdbc.queryForObject(
            "SELECT COUNT(*) FROM \"Seance_tutorat\" WHERE id_tuteur = ? AND statut_seance = 'VALIDEE'",
            Integer.class, matriculeTuteur);
        return n == null ? 0 : n;
    }

    public Optional<SeanceTutorat> trouverParId(int id) {
        return jdbc.query(SELECT_SEANCE + "WHERE s.id_seance = ?", MAPPER, id)
            .stream().findFirst();
    }

    /** Réserve la séance si elle est encore disponible. Un seul étudiant peut réussir. */
    public boolean reserver(int idSeance, int matriculeEtudiant) {
        return jdbc.update(
            "UPDATE \"Seance_tutorat\" SET statut_seance = 'RESERVEE', id_etudiant = ? " +
            "WHERE id_seance = ? AND statut_seance = 'DISPONIBLE'",
            matriculeEtudiant, idSeance) == 1;
    }

    /** Change le statut seulement si la séance est dans l'état attendu. */
    public boolean changerStatut(int idSeance, String ancien, String nouveau) {
        return jdbc.update(
            "UPDATE \"Seance_tutorat\" SET statut_seance = ? WHERE id_seance = ? AND statut_seance = ?",
            nouveau, idSeance, ancien) == 1;
    }

    /** Met à jour une séance appartenant au tuteur tant qu'elle est encore disponible. */
    public boolean modifierDisponible(int idSeance, int matriculeTuteur, SeanceRequest r) {
        return jdbc.update(
            "UPDATE \"Seance_tutorat\" SET description = ?, prix_seance = ?, date_heure = ?, " +
            "duree_seance = ?, id_matiere = ? " +
            "WHERE id_seance = ? AND id_tuteur = ? AND statut_seance = 'DISPONIBLE'",
            r.description(), r.prixSeance(), Timestamp.valueOf(r.dateHeure()),
            r.dureeSeance(), r.idMatiere(), idSeance, matriculeTuteur) == 1;
    }
}