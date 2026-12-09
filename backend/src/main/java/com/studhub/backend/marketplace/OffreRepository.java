package com.studhub.backend.marketplace;

import java.util.List;
import java.util.Optional;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.stereotype.Repository;

@Repository
public class OffreRepository {

    private final JdbcTemplate jdbc;

    public OffreRepository(JdbcTemplate jdbc) { this.jdbc = jdbc; }

    private static final RowMapper<Offre> MAPPER = (rs, n) -> new Offre(
        rs.getInt("id_offre"),
        rs.getString("titre"),
        rs.getString("description"),
        rs.getInt("prix"),
        rs.getBoolean("disponible"),
        rs.getTimestamp("date_publication").toLocalDateTime(),
        rs.getInt("id_matricule_ecam"));

    public int creer(int matricule, OffreRequest o) {
        return jdbc.queryForObject(
            "INSERT INTO \"Offres_marketplace\" (titre, description, prix, disponible, date_publication, id_matricule_ecam) " +
            "VALUES (?, ?, ?, true, now(), ?) RETURNING id_offre",
            Integer.class, o.titre(), o.description(), o.prix(), matricule);
    }

    public List<Offre> listerDisponibles() {
        return jdbc.query(
            "SELECT * FROM \"Offres_marketplace\" WHERE disponible = true ORDER BY date_publication DESC", MAPPER);
    }

    public Optional<Offre> trouverParId(int id) {
        return jdbc.query("SELECT * FROM \"Offres_marketplace\" WHERE id_offre = ?", MAPPER, id)
            .stream().findFirst();
    }

    /** Marque l'offre vendue. Renvoie false si elle ne l'était plus disponible (déjà achetée). */
    public boolean marquerIndisponible(int id) {
        return jdbc.update(
            "UPDATE \"Offres_marketplace\" SET disponible = false WHERE id_offre = ? AND disponible = true",
            id) == 1;
    }
}