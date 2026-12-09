package com.studhub.backend.cours;

import java.util.List;
import java.util.Optional;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.stereotype.Repository;

@Repository
public class CoursRepository {

    private final JdbcTemplate jdbc;

    public CoursRepository(JdbcTemplate jdbc) { this.jdbc = jdbc; }

    private static final RowMapper<Cours> MAPPER = (rs, n) -> new Cours(
        rs.getInt("id_cours"),
        rs.getString("titre"),
        rs.getString("description"),
        rs.getString("chemin_fichier"),
        rs.getString("nom_original"),
        rs.getDate("date_depot").toLocalDate(),
        rs.getInt("prix"),
        rs.getString("statut_cours"),
        rs.getInt("id_matiere"),
        rs.getInt("id_matricule_ecam"));

    public int creer(Cours c) {
        return jdbc.queryForObject(
            "INSERT INTO \"Cours\" (titre, description, chemin_fichier, nom_original, " +
            "date_depot, prix, statut_cours, id_matiere, id_matricule_ecam) " +
            "VALUES (?, ?, ?, ?, now(), ?, ?, ?, ?) RETURNING id_cours",
            Integer.class,
            c.titre(), c.description(), c.cheminFichier(), c.nomOriginal(),
            c.prix(), c.statutCours(), c.idMatiere(), c.idMatriculeEcam());
    }

    public List<Cours> listerValides() {
        return jdbc.query(
            "SELECT * FROM \"Cours\" WHERE statut_cours = 'VALIDE' ORDER BY date_depot DESC", MAPPER);
    }

    public Optional<Cours> trouverParId(int id) {
        return jdbc.query("SELECT * FROM \"Cours\" WHERE id_cours = ?", MAPPER, id)
            .stream().findFirst();
    }

    public boolean aAcces(int matricule, int idCours) {
        Integer n = jdbc.queryForObject(
            "SELECT COUNT(*) FROM \"Acheter_acces\" WHERE id_matricule_ecam = ? AND id_cours = ?",
            Integer.class, matricule, idCours);
        return n != null && n > 0;
    }

    public void enregistrerAcces(int matricule, int idCours, int montant) {
        jdbc.update(
            "INSERT INTO \"Acheter_acces\" (id_matricule_ecam, id_cours, date_achat, montant_paye) " +
            "VALUES (?, ?, now(), ?)", matricule, idCours, montant);
    }

    public boolean voter(int idCours, int matricule, int valeur) {
        return jdbc.update(
            "INSERT INTO \"Vote_cours\" (id_cours, id_matricule_ecam, valeur, date_vote) " +
            "VALUES (?, ?, ?, now()) ON CONFLICT DO NOTHING",
            idCours, matricule, valeur) == 1;
    }

    public int compterVotes(int idCours, int valeur) {
        Integer n = jdbc.queryForObject(
            "SELECT COUNT(*) FROM \"Vote_cours\" WHERE id_cours = ? AND valeur = ?",
            Integer.class, idCours, valeur);
        return n == null ? 0 : n;
    }

    /** Un seul gagnant en cas de votes simultanés : l'UPDATE ne réussit que si le statut est encore l'ancien. */
    public boolean changerStatut(int idCours, String ancien, String nouveau) {
        return jdbc.update(
            "UPDATE \"Cours\" SET statut_cours = ? WHERE id_cours = ? AND statut_cours = ?",
            nouveau, idCours, ancien) == 1;
    }

    /** Renvoie true une seule fois par cours : sert à ne verser la récompense qu'une fois. */
    public boolean marquerRecompenseVersee(int idCours) {
        return jdbc.update(
            "UPDATE \"Cours\" SET recompense_versee = true WHERE id_cours = ? AND recompense_versee = false",
            idCours) == 1;
    }
}