package com.studhub.backend.config;

import java.util.List;

import org.springframework.boot.CommandLineRunner;
import org.springframework.context.annotation.Profile;
import org.springframework.core.annotation.Order;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import com.studhub.backend.economy.PortefeuilleRepository;
import com.studhub.backend.economy.TokenService;
import com.studhub.backend.utilisateur.Utilisateur;
import com.studhub.backend.utilisateur.UtilisateurRepository;

@Component
@Profile("!test")
@Order(1)
public class DataSeeder implements CommandLineRunner {

    private final UtilisateurRepository utilisateurRepo;
    private final PortefeuilleRepository portefeuilleRepo;
    private final TokenService tokenService;
    private final JdbcTemplate jdbc;
    private final BCryptPasswordEncoder encoder = new BCryptPasswordEncoder();

    public DataSeeder(UtilisateurRepository utilisateurRepo,
                      PortefeuilleRepository portefeuilleRepo,
                      TokenService tokenService,
                      JdbcTemplate jdbc) {
        this.utilisateurRepo = utilisateurRepo;
        this.portefeuilleRepo = portefeuilleRepo;
        this.tokenService = tokenService;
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

        // 1. Création de 5 étudiants ECAM avec des soldes variés
        record EtudiantSeed(int matricule, String nom, String prenom, String email, int soldeInitial) {}

        List<EtudiantSeed> etudiants = List.of(
            new EtudiantSeed(21001, "Dupont", "Alice", "21001@ecam.be", 120),
            new EtudiantSeed(21002, "Martin", "Lucas", "21002@ecam.be", 45),
            new EtudiantSeed(21003, "Bernard", "Chloé", "21003@ecam.be", 650), // Au-dessus du seuil d'érosion
            new EtudiantSeed(21004, "Lambert", "Noah", "21004@ecam.be", 20),   // Dotation initiale standard
            new EtudiantSeed(21005, "Moreau", "Emma", "21005@ecam.be", 210)
        );

        for (EtudiantSeed e : etudiants) {
            if (!utilisateurRepo.existeParEmail(e.email())) {
                // Le portefeuille naît à 0, puis la dotation arrive par un vrai mouvement de création
                // (émetteur vide) : c'est ce qui garde le bilan des tokens cohérent.
                int idPortefeuille = portefeuilleRepo.creer(0);
                tokenService.creer(idPortefeuille, e.soldeInitial(), "DOTATION_INITIALE");

                utilisateurRepo.creer(new Utilisateur(
                    e.matricule(),
                    e.nom(),
                    e.prenom(),
                    hashMdp,
                    e.email(),
                    idPortefeuille
                ));
            }
        }

        // 2. Quelques offres réalistes sur la Marketplace (si la table est vide)
        Integer nbOffres = jdbc.queryForObject("SELECT COUNT(*) FROM \"Offres_marketplace\"", Integer.class);
        if (nbOffres != null && nbOffres == 0) {
            jdbc.update(
                "INSERT INTO \"Offres_marketplace\" (titre, description, prix, disponible, date_publication, id_matricule_ecam) VALUES " +
                "('Calculatrice TI-83 Premium CE', 'Parfait état avec câble USB, idéale pour les examens de math/physique.', 35, true, now(), 21001)," +
                "('Syllabus complet Algorithmique & Java', 'Version papier annotée proprement + fiches récapitulatives.', 15, true, now(), 21003)," +
                "('Kit Arduino Uno + capteurs', 'Boîte complète utilisée en labo d''électronique BA2, rien ne manque.', 40, true, now(), 21005)," +
                "('Souris ergonomique Logitech MX', 'Très peu servie, vendue avec récepteur USB.', 25, true, now(), 21002)"
            );
        }

        System.out.println("[DataSeeder] Peuplement terminé avec succès (5 utilisateurs + offres marketplace).");
    }
}