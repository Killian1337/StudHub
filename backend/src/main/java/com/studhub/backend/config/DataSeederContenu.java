package com.studhub.backend.config;

import java.nio.charset.StandardCharsets;
import java.sql.Timestamp;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Locale;

import org.springframework.boot.CommandLineRunner;
import org.springframework.context.annotation.Profile;
import org.springframework.core.annotation.Order;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

import com.studhub.backend.cours.Cours;
import com.studhub.backend.cours.CoursRepository;
import com.studhub.backend.cours.StockagePdfService;
import com.studhub.backend.forum.ForumService;
import com.studhub.backend.forum.PostForum;
import com.studhub.backend.forum.PostForumRepository;
import com.studhub.backend.forum.ReponseForumRepository;
import com.studhub.backend.marketplace.OffreRepository;
import com.studhub.backend.marketplace.OffreRequest;
import com.studhub.backend.utilisateur.UtilisateurRepository;

@Component
@Profile("!test")
@Order(2)
public class DataSeederContenu implements CommandLineRunner {

    private static final String MARQUEUR = "Thermodynamique - synthèse des chapitres 1 à 4";

    private final JdbcTemplate jdbc;
    private final PlatformTransactionManager transactionManager;
    private final UtilisateurRepository utilisateurRepo;
    private final PostForumRepository postRepo;
    private final ReponseForumRepository reponseRepo;
    private final ForumService forumService;
    private final CoursRepository coursRepo;
    private final OffreRepository offreRepo;
    private final StockagePdfService stockage;

    public DataSeederContenu(JdbcTemplate jdbc, PlatformTransactionManager transactionManager,
                             UtilisateurRepository utilisateurRepo, PostForumRepository postRepo,
                             ReponseForumRepository reponseRepo, ForumService forumService,
                             CoursRepository coursRepo, OffreRepository offreRepo,
                             StockagePdfService stockage) {
        this.jdbc = jdbc;
        this.transactionManager = transactionManager;
        this.utilisateurRepo = utilisateurRepo;
        this.postRepo = postRepo;
        this.reponseRepo = reponseRepo;
        this.forumService = forumService;
        this.coursRepo = coursRepo;
        this.offreRepo = offreRepo;
        this.stockage = stockage;
    }

    @Override
    public void run(String... args) {
        Integer deja = jdbc.queryForObject("SELECT COUNT(*) FROM \"Cours\" WHERE titre = ?", Integer.class, MARQUEUR);
        if (deja != null && deja > 0) {
            System.out.println("[DataSeederContenu] Contenu de démonstration déjà présent.");
            return;
        }
        for (int matricule = 21001; matricule <= 21005; matricule++) {
            if (utilisateurRepo.trouverParMatricule(matricule).isEmpty()) {
                System.out.println("[DataSeederContenu] Utilisateurs de test absents, contenu non créé.");
                return;
            }
        }
        Integer nbMatieres = jdbc.queryForObject("SELECT COUNT(*) FROM \"Matieres\"", Integer.class);
        if (nbMatieres == null || nbMatieres == 0) {
            System.out.println("[DataSeederContenu] Aucune matière en base, contenu non créé.");
            return;
        }

        try {
            new TransactionTemplate(transactionManager).executeWithoutResult(status -> semer());
            System.out.println("[DataSeederContenu] Contenu de démonstration créé (forum, cours, séances, offres).");
        } catch (Exception e) {
            System.out.println("[DataSeederContenu] Échec, rien n'a été créé : " + e.getMessage());
        }
    }

    private void semer() {
        // ----- Cours (avec un vrai PDF généré) -----
        record CoursSeed(String titre, String description, int prix, int auteur, String matiere) {}
        List<CoursSeed> cours = List.of(
            new CoursSeed(MARQUEUR, "Résumé clair avec les formules clés et des exemples d'examen.", 15, 21001, "Thermodynamique"),
            new CoursSeed("Algorithmique - fiches de révision", "Complexité, tris, graphes : l'essentiel en quelques pages.", 10, 21003, "Informatique"),
            new CoursSeed("Réseaux - TD corrigés sur l'adressage IPv4", "Sous-réseaux, masques et passerelles, avec corrections détaillées.", 20, 21005, "Réseaux"),
            new CoursSeed("Mathématiques - équations différentielles", "Méthodes de résolution et exercices types d'examen.", 12, 21002, "Mathématiques")
        );
        for (CoursSeed c : cours) {
            String nomStocke = stockage.enregistrerOctets(pdfSimple(c.titre()));
            coursRepo.creer(new Cours(0, c.titre(), c.description(), nomStocke,
                c.titre().replace(' ', '_') + ".pdf", null, c.prix(), "VALIDE",
                idMatiere(c.matiere()), c.auteur()));
        }

        // ----- Forum -----
        int p1 = postRepo.creer(new PostForum(0, "Comment résoudre une équation différentielle du second ordre ?",
            "Je bloque sur la méthode du polynôme caractéristique, quelqu'un peut m'expliquer ?", null, 21002));
        int r1 = reponseRepo.creer(p1, 21001, "Cherche d'abord les racines du polynôme caractéristique, puis écris la solution générale selon leur nature.");
        reponseRepo.creer(p1, 21004, "Regarde aussi la méthode de la variation des constantes si le second membre n'est pas nul.");
        forumService.accepterReponse(21002, r1);

        int p2 = postRepo.creer(new PostForum(0, "Quelle différence entre un mutex et un sémaphore ?",
            "J'ai du mal à voir quand utiliser l'un plutôt que l'autre en programmation concurrente.", null, 21004));
        int r2 = reponseRepo.creer(p2, 21003, "Un mutex protège une ressource pour un seul thread à la fois, un sémaphore autorise N accès simultanés.");
        forumService.accepterReponse(21004, r2);

        int p3 = postRepo.creer(new PostForum(0, "Conseils pour réviser l'examen de thermodynamique ?",
            "Vous avez des méthodes ou des annales à recommander ?", null, 21005));
        reponseRepo.creer(p3, 21001, "Refais les exercices de TD sans regarder la correction, et apprends bien les cycles classiques.");
        reponseRepo.creer(p3, 21003, "Les annales des deux dernières années tombent souvent sur les mêmes types de problèmes.");

        // ----- Séances de tutorat -----
        record SeanceSeed(String description, int prix, int jours, int heure, int duree, int tuteur, String matiere) {}
        List<SeanceSeed> seances = List.of(
            new SeanceSeed("Révision de thermodynamique : cycles et rendements", 20, 2, 18, 45, 21001, "Thermodynamique"),
            new SeanceSeed("Algorithmique : tris et complexité", 30, 3, 14, 60, 21003, "Informatique"),
            new SeanceSeed("Réseaux : adressage IPv4 et sous-réseaux", 25, 5, 10, 90, 21004, "Réseaux"),
            new SeanceSeed("Mathématiques : équations différentielles", 35, 7, 16, 60, 21005, "Mathématiques")
        );
        for (SeanceSeed s : seances) {
            LocalDateTime date = LocalDateTime.now().plusDays(s.jours()).withHour(s.heure()).withMinute(0).withSecond(0).withNano(0);
            jdbc.update("INSERT INTO \"Seance_tutorat\" (description, prix_seance, statut_seance, date_heure, duree_seance, id_matiere, id_tuteur) "
                + "VALUES (?, ?, 'DISPONIBLE', ?, ?, ?, ?)",
                s.description(), s.prix(), Timestamp.valueOf(date), s.duree(), idMatiere(s.matiere()), s.tuteur());
        }

        // ----- Offres marketplace -----
        offreRepo.creer(21002, new OffreRequest("Cahier de TD d'électronique relié", "Annoté, en très bon état.", 8));
        offreRepo.creer(21004, new OffreRequest("Blouse de laboratoire taille M", "Portée une seule année.", 12));
        offreRepo.creer(21005, new OffreRequest("Calculatrice scientifique Casio", "Fonctionne parfaitement, piles neuves.", 18));
        offreRepo.creer(21003, new OffreRequest("Livre d'algorithmique (édition française)", "Quelques surlignages, très bon état.", 30));
    }

    private int idMatiere(String nom) {
        List<Integer> ids = jdbc.queryForList(
            "SELECT id_matiere FROM \"Matieres\" WHERE nom_matiere = ?", Integer.class, nom);
        if (ids.isEmpty()) {
            throw new IllegalStateException("Matière introuvable : " + nom);
        }
        return ids.get(0);
    }

    /** Génère un PDF d'une page contenant le titre, valide et lisible par n'importe quel lecteur. */
    private static byte[] pdfSimple(String texte) {
        String safe = texte.replace("\\", "\\\\").replace("(", "\\(").replace(")", "\\)");
        String flux = "BT /F1 20 Tf 50 780 Td (" + safe + ") Tj ET";
        String[] objets = {
            "<< /Type /Catalog /Pages 2 0 R >>",
            "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
            "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>",
            "<< /Length " + flux.length() + " >>\nstream\n" + flux + "\nendstream",
            "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>"
        };
        StringBuilder sb = new StringBuilder("%PDF-1.4\n");
        int[] positions = new int[objets.length];
        for (int i = 0; i < objets.length; i++) {
            positions[i] = sb.length();
            sb.append(i + 1).append(" 0 obj\n").append(objets[i]).append("\nendobj\n");
        }
        int xref = sb.length();
        sb.append("xref\n0 ").append(objets.length + 1).append("\n0000000000 65535 f \n");
        for (int p : positions) {
            sb.append(String.format(Locale.ROOT, "%010d 00000 n \n", p));
        }
        sb.append("trailer\n<< /Size ").append(objets.length + 1).append(" /Root 1 0 R >>\nstartxref\n")
          .append(xref).append("\n%%EOF\n");
        return sb.toString().getBytes(StandardCharsets.ISO_8859_1);
    }
}