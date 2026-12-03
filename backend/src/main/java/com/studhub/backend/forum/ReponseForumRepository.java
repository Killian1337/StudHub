package com.studhub.backend.forum;

import java.util.List;
import java.util.Optional;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.stereotype.Repository;

@Repository
public class ReponseForumRepository {

    private final JdbcTemplate jdbc;

    public ReponseForumRepository(JdbcTemplate jdbc) { this.jdbc = jdbc; }

    private static final RowMapper<ReponseForum> MAPPER = (rs, n) -> new ReponseForum(
        rs.getInt("id_reponse"),
        rs.getString("contenu"),
        rs.getTimestamp("date_reponse").toLocalDateTime(),
        rs.getBoolean("est_acceptee"),
        rs.getInt("id_poste"),
        rs.getInt("id_matricule_ecam"));

    public int creer(int idPoste, int matricule, String contenu) {
        return jdbc.queryForObject(
            "INSERT INTO \"Reponse_forum\" (contenu, date_reponse, est_acceptee, id_poste, id_matricule_ecam) " +
            "VALUES (?, now(), false, ?, ?) RETURNING id_reponse",
            Integer.class, contenu, idPoste, matricule);
    }

    public List<ReponseForum> listerParPost(int idPoste) {
        return jdbc.query(
            "SELECT * FROM \"Reponse_forum\" WHERE id_poste = ? ORDER BY est_acceptee DESC, date_reponse",
            MAPPER, idPoste);
    }

    public Optional<ReponseForum> trouverParId(int id) {
        return jdbc.query("SELECT * FROM \"Reponse_forum\" WHERE id_reponse = ?", MAPPER, id)
            .stream().findFirst();
    }

    public boolean existeAcceptee(int idPoste) {
        Integer n = jdbc.queryForObject(
            "SELECT COUNT(*) FROM \"Reponse_forum\" WHERE id_poste = ? AND est_acceptee = true",
            Integer.class, idPoste);
        return n != null && n > 0;
    }

    public void marquerAcceptee(int idReponse) {
        jdbc.update("UPDATE \"Reponse_forum\" SET est_acceptee = true WHERE id_reponse = ?", idReponse);
    }
}