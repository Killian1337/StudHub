package com.studhub.backend.tutorat;

import java.util.List;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

import com.studhub.backend.utilisateur.Utilisateur;

@Repository
public class AvisTutoratRepository {

    private final JdbcTemplate jdbc;

    public AvisTutoratRepository(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    /** Insère un avis unique pour une séance validée. Renvoie false si la séance a déjà été notée. */
    public boolean creer(int idSeance, int idEtudiant, int idTuteur, int note, String commentaire) {
        return jdbc.update(
            "INSERT INTO \"Avis_tutorat\" (id_seance, id_etudiant, id_tuteur, note, commentaire, date_avis) " +
            "VALUES (?, ?, ?, ?, ?, now()) ON CONFLICT (id_seance) DO NOTHING",
            idSeance, idEtudiant, idTuteur, note, commentaire) == 1;
    }

    /** Liste les avis reçus par un tuteur (nom étudiant au format Prénom N.). */
    public List<TuteurProfileResponse.AvisPublic> listerParTuteur(int idTuteur) {
        return jdbc.query(
            "SELECT a.id_seance, a.note, a.commentaire, a.date_avis, a.id_etudiant, " +
            "u.prenom AS etudiant_prenom, u.nom AS etudiant_nom, " +
            "m.nom_matiere, s.description AS description_seance " +
            "FROM \"Avis_tutorat\" a " +
            "JOIN \"Utilisateur\" u ON u.id_matricule_ecam = a.id_etudiant " +
            "JOIN \"Seance_tutorat\" s ON s.id_seance = a.id_seance " +
            "LEFT JOIN \"Matieres\" m ON m.id_matiere = s.id_matiere " +
            "WHERE a.id_tuteur = ? " +
            "ORDER BY a.date_avis DESC",
            (rs, n) -> new TuteurProfileResponse.AvisPublic(
                rs.getInt("id_seance"),
                rs.getInt("note"),
                rs.getString("commentaire"),
                rs.getTimestamp("date_avis").toLocalDateTime(),
                Utilisateur.nomAffiche(
                    rs.getString("etudiant_prenom"),
                    rs.getString("etudiant_nom"),
                    rs.getInt("id_etudiant")),
                rs.getString("nom_matiere"),
                rs.getString("description_seance")),
            idTuteur);
    }
}
