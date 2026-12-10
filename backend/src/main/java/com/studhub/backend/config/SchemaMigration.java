package com.studhub.backend.config;

import org.springframework.boot.CommandLineRunner;
import org.springframework.core.annotation.Order;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

@Component
@Order(0)
public class SchemaMigration implements CommandLineRunner {

    private final JdbcTemplate jdbc;

    public SchemaMigration(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    @Override
    public void run(String... args) {
        jdbc.execute("ALTER TABLE \"Offres_marketplace\" ADD COLUMN IF NOT EXISTS categorie text");
        jdbc.execute("ALTER TABLE \"Offres_marketplace\" ADD COLUMN IF NOT EXISTS etat text DEFAULT 'Bon état' NOT NULL");
        jdbc.execute("ALTER TABLE \"Offres_marketplace\" ADD COLUMN IF NOT EXISTS images text[] DEFAULT '{}' NOT NULL");
        jdbc.execute(
            "DO $$ BEGIN " +
            "IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_offre_images') THEN " +
            "ALTER TABLE \"Offres_marketplace\" ADD CONSTRAINT chk_offre_images CHECK (cardinality(images) <= 5); " +
            "END IF; END $$;");
        jdbc.execute(
            "CREATE TABLE IF NOT EXISTS \"Avis_marketplace\" (" +
            "id_transaction integer PRIMARY KEY REFERENCES \"Enregistrement_marketplace\"(id_transaction), " +
            "id_acheteur integer NOT NULL REFERENCES \"Utilisateur\"(id_matricule_ecam), " +
            "id_vendeur integer NOT NULL REFERENCES \"Utilisateur\"(id_matricule_ecam), " +
            "note integer NOT NULL CONSTRAINT chk_avis_note CHECK (note >= 1 AND note <= 5), " +
            "commentaire text, " +
            "date_avis timestamp without time zone DEFAULT now() NOT NULL, " +
            "CONSTRAINT chk_avis_pas_soi_meme CHECK (id_acheteur <> id_vendeur))");
        jdbc.execute(
            "CREATE INDEX IF NOT EXISTS idx_avis_vendeur ON \"Avis_marketplace\" (id_vendeur)");
    }
}
