package com.studhub.backend.tutorat;

import java.sql.Timestamp;
import java.util.List;
import java.util.Optional;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.stereotype.Repository;

@Repository
public class SeanceTutoratRepository {

    private final JdbcTemplate jdbc;

    public SeanceTutoratRepository(JdbcTemplate jdbc) { this.jdbc = jdbc; }

    private static final RowMapper<SeanceTutorat> MAPPER = (rs, n) -> new SeanceTutorat(
        rs.getInt("id_seance"),
        rs.getString("description"),
        rs.getInt("prix_seance"),
        rs.getString("statut_seance"),
        rs.getTimestamp("date_heure").toLocalDateTime(),
        rs.getInt("duree_seance"),
        rs.getInt("id_matiere"),
        rs.getInt("id_tuteur"),
        (Integer) rs.getObject("id_etudiant"));

    public int creer(SeanceRequest r, int matriculeTuteur) {
        return jdbc.queryForObject(
            "INSERT INTO \"Seance_tutorat\" (description, prix_seance, statut_seance, date_heure, " +
            "duree_seance, id_matiere, id_tuteur) VALUES (?, ?, 'DISPONIBLE', ?, ?, ?, ?) RETURNING id_seance",
            Integer.class, r.description(), r.prixSeance(), Timestamp.valueOf(r.dateHeure()),
            r.dureeSeance(), r.idMatiere(), matriculeTuteur);
    }

    public List<SeanceTutorat> listerDisponibles() {
        return jdbc.query(
            "SELECT * FROM \"Seance_tutorat\" WHERE statut_seance = 'DISPONIBLE' AND date_heure > now() " +
            "ORDER BY date_heure", MAPPER);
    }

    public List<SeanceTutorat> listerDisponiblesParMatiere(int idMatiere) {
        return jdbc.query(
            "SELECT * FROM \"Seance_tutorat\" WHERE statut_seance = 'DISPONIBLE' AND date_heure > now() " +
            "AND id_matiere = ? ORDER BY date_heure", MAPPER, idMatiere);
    }

    public List<SeanceTutorat> listerParUtilisateur(int matricule) {
        return jdbc.query(
            "SELECT * FROM \"Seance_tutorat\" WHERE id_tuteur = ? OR id_etudiant = ? ORDER BY date_heure DESC",
            MAPPER, matricule, matricule);
    }

    public Optional<SeanceTutorat> trouverParId(int id) {
        return jdbc.query("SELECT * FROM \"Seance_tutorat\" WHERE id_seance = ?", MAPPER, id)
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
}