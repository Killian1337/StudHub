package com.studhub.backend.cours;

import java.math.BigDecimal;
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
}