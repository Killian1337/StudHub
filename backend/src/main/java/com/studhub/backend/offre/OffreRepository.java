package com.studhub.backend.offre;

import java.math.BigDecimal;
import java.sql.Timestamp;
import java.time.LocalDateTime;
import java.util.List;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

@Repository
public class OffreRepository {

    private final JdbcClient jdbc;

    public OffreRepository(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    public List<Offre> listerDisponibles() {
        String sql = """
            SELECT o.id_offre, o.titre, o.prix, o.description, o.id_matricule_ecam, u.prenom
            FROM "Offres_marketplace" o
            JOIN "Utilisateur" u ON u.id_matricule_ecam = o.id_matricule_ecam
            WHERE o.disponible = true
            ORDER BY o.date_publication DESC
            """;

        return jdbc.sql(sql)
            .query((rs, rowNum) -> new Offre(
                rs.getInt("id_offre"),
                rs.getString("titre"),
                rs.getBigDecimal("prix"),
                "/products/calculatrice.jpg",
                "Marketplace",
                rs.getString("description") != null ? rs.getString("description") : "",
                rs.getString("prenom"),
                "Bon état",
                rs.getInt("id_matricule_ecam")
            ))
            .list();
    }

    public int creer(String titre, String description, BigDecimal prix, int matriculeVendeur) {
        String sql = """
            INSERT INTO "Offres_marketplace"
                (titre, description, prix, disponible, date_publication, id_matricule_ecam)
            VALUES (:titre, :description, :prix, true, :datePub, :matricule)
            RETURNING id_offre
            """;

        return jdbc.sql(sql)
            .param("titre", titre)
            .param("description", description)
            .param("prix", prix)
            .param("datePub", Timestamp.valueOf(LocalDateTime.now()))
            .param("matricule", matriculeVendeur)
            .query(Integer.class)
            .single();
    }
}