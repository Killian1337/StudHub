package com.studhub.backend.config;

import com.studhub.backend.utilisateur.PortefeuilleRepository;
import com.studhub.backend.utilisateur.Utilisateur;
import com.studhub.backend.utilisateur.UtilisateurRepository;
import org.springframework.boot.CommandLineRunner;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.List;

@Component
public class DataSeeder implements CommandLineRunner {

    private final UtilisateurRepository utilisateurRepo;
    private final PortefeuilleRepository portefeuilleRepo;
    private final JdbcTemplate jdbc;
    private final BCryptPasswordEncoder encoder = new BCryptPasswordEncoder();

    public DataSeeder(UtilisateurRepository utilisateurRepo,
                      PortefeuilleRepository portefeuilleRepo,
                      JdbcTemplate jdbc) {
        this.utilisateurRepo = utilisateurRepo;
        this.portefeuilleRepo = portefeuilleRepo;
        this.jdbc = jdbc;
    }

    @Override
    @Transactional
    public void run(String... args) {
        // Idempotent : ne s'exécute que si les utilisateurs de test n'existent pas encore
        if (utilisateurRepo.trouverParMatricule(21001).isPresent()) {
            System.out.println("[DataSeeder] Base déjà peuplée, aucune insertion nécessaire.");
            return;
        }

        System.out.println("[DataSeeder] Initialisation des données de test StudHub...");

        // Mot de passe commun pour tous les comptes de test : "StudHub2026!"
        String hashMdp = encoder.encode("StudHub2026!");

        // 1. Création de 5 étudiants ECAM avec des soldes variés (pour tester achats, escrow et érosion)
        record EtudiantSeed(int matricule, String nom, String prenom, String email, BigDecimal soldeInitial) {}

        List<EtudiantSeed> etudiants = List.of(
            new EtudiantSeed(21001, "Dupont", "Alice", "21001@ecam.be", new BigDecimal("120.00")),
            new EtudiantSeed(21002, "Martin", "Lucas", "21002@ecam.be", new BigDecimal("45.00")),
            new EtudiantSeed(21003, "Bernard", "Chloé", "21003@ecam.be", new BigDecimal("650.00")), // Au-dessus du seuil d'érosion
            new EtudiantSeed(21004, "Lambert", "Noah", "21004@ecam.be", new BigDecimal("20.00")),  // Dotation initiale standard
            new EtudiantSeed(21005, "Moreau", "Emma", "21005@ecam.be", new BigDecimal("210.00"))
        );

        for (EtudiantSeed e : etudiants) {
            if (!utilisateurRepo.existeParEmail(e.email())) {
                int idPortefeuille = portefeuilleRepo.creer(e.soldeInitial());
                Utilisateur u = new Utilisateur(
                    e.matricule(),
                    e.nom(),
                    e.prenom(),
                    hashMdp,
                    e.email(),
                    idPortefeuille
                );
                utilisateurRepo.creer(u);

                // Trace la dotation dans Mouvement_token
                jdbc.update(
                    "INSERT INTO \"Mouvement_token\" (montant, motif, date_mouvement, statut, id_portefeuille_emetteur, id_portefeuille_destinataire) " +
                    "VALUES (?, 'DOTATION_INITIALE', now(), 'VALIDE', ?, ?)",
                    e.soldeInitial(), idPortefeuille, idPortefeuille
                );
            }
        }

        // 2. Peuplement de quelques offres réalistes sur la Marketplace (si la table est vide)
        Integer nbOffres = jdbc.queryForObject("SELECT COUNT(*) FROM \"Offres_marketplace\"", Integer.class);
        if (nbOffres != null && nbOffres == 0) {
            jdbc.update(
                "INSERT INTO \"Offres_marketplace\" (titre, description, prix, disponible, date_publication, id_matricule_ecam) VALUES " +
                "('Calculatrice TI-83 Premium CE', 'Parfait état avec câble USB, idéale pour les examens de math/physique.', 35.0, true, now(), 21001)," +
                "('Syllabus complet Algorithmique & Java', 'Version papier annotée proprement + fiches récapitulatives.', 15.0, true, now(), 21003)," +
                "('Kit Arduino Uno + capteurs', 'Boîte complète utilisée en labo d''électronique BA2, rien ne manque.', 40.0, true, now(), 21005)," +
                "('Souris ergonomique Logitech MX', 'Très peu servie, vendue avec récepteur USB.', 25.0, true, now(), 21002)"
            );
        }

        System.out.println("[DataSeeder] Peuplement terminé avec succès (5 utilisateurs + offres marketplace).");
    }
}