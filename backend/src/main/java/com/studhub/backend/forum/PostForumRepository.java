package com.studhub.backend.forum;

import java.util.List;
import java.util.Optional;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.stereotype.Repository;

@Repository
public class PostForumRepository {

    private final JdbcTemplate jdbc;

    public PostForumRepository(JdbcTemplate jdbc) { this.jdbc = jdbc; }

    private static final RowMapper<PostForum> MAPPER = (rs, n) -> new PostForum(
        rs.getInt("id_poste"),
        rs.getString("titre"),
        rs.getString("description_poste"),
        rs.getTimestamp("date_creation").toLocalDateTime(),
        rs.getInt("id_matricule_ecam"));

    public int creer(PostForum p) {
        return jdbc.queryForObject(
            "INSERT INTO \"Poste_forum\" (titre, description_poste, date_creation, id_matricule_ecam) " +
            "VALUES (?, ?, now(), ?) RETURNING id_poste",
            Integer.class, p.titre(), p.descriptionPoste(), p.idMatriculeEcam());
    }

    public List<PostForum> lister() {
        return jdbc.query("SELECT * FROM \"Poste_forum\" ORDER BY date_creation DESC", MAPPER);
    }

    public Optional<PostForum> trouverParId(int id) {
        return jdbc.query("SELECT * FROM \"Poste_forum\" WHERE id_poste = ?", MAPPER, id)
            .stream().findFirst();
    }
}