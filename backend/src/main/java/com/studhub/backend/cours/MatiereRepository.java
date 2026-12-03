package com.studhub.backend.cours;

import java.util.List;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

@Repository
public class MatiereRepository {

    private final JdbcTemplate jdbc;

    public MatiereRepository(JdbcTemplate jdbc) { this.jdbc = jdbc; }

    public List<Matiere> lister() {
        return jdbc.query("SELECT id_matiere, nom_matiere FROM \"Matieres\" ORDER BY nom_matiere",
            (rs, n) -> new Matiere(rs.getInt("id_matiere"), rs.getString("nom_matiere")));
    }

    public int creer(String nom) {
        return jdbc.queryForObject(
            "INSERT INTO \"Matieres\" (nom_matiere) VALUES (?) RETURNING id_matiere",
            Integer.class, nom);
    }
}