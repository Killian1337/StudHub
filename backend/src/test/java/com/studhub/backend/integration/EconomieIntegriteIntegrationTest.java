package com.studhub.backend.integration;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.ThreadLocalRandom;
import java.util.concurrent.atomic.AtomicInteger;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIf;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.dao.DataAccessException;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.web.server.ResponseStatusException;

import com.studhub.backend.cours.MatiereRepository;
import com.studhub.backend.economy.PortefeuilleRepository;
import com.studhub.backend.economy.TokenController;
import com.studhub.backend.economy.TokenService;
import com.studhub.backend.forum.ForumService;
import com.studhub.backend.forum.PostForum;
import com.studhub.backend.forum.PostForumRepository;
import com.studhub.backend.marketplace.MarketplaceService;
import com.studhub.backend.marketplace.Offre;
import com.studhub.backend.marketplace.OffreRepository;
import com.studhub.backend.marketplace.OffreRequest;
import com.studhub.backend.tutorat.SeanceRequest;
import com.studhub.backend.tutorat.TutoratService;
import com.studhub.backend.utilisateur.Utilisateur;
import com.studhub.backend.utilisateur.UtilisateurService;

@SpringBootTest
@ActiveProfiles("test")
@EnabledIf("estBaseTestDisponible")
@DisplayName("Tests d'intégration & stress PostgreSQL — invariants comptables (1 000 000 STK)")
class EconomieIntegriteIntegrationTest {

    private static final AtomicInteger SEQ = new AtomicInteger(ThreadLocalRandom.current().nextInt(100_000, 700_000));

    @Autowired private JdbcTemplate jdbc;
    @Autowired private TokenController tokenController;
    @Autowired private TokenService tokenService;
    @Autowired private PortefeuilleRepository portefeuilleRepo;
    @Autowired private UtilisateurService utilisateurService;
    @Autowired private OffreRepository offreRepo;
    @Autowired private MarketplaceService marketplaceService;
    @Autowired private TutoratService tutoratService;
    @Autowired private MatiereRepository matiereRepo;
    @Autowired private PostForumRepository postRepo;
    @Autowired private ForumService forumService;

    /** Active automatiquement cette suite dès qu'une base PostgreSQL de test est joignable (local ou CI). */
    static boolean estBaseTestDisponible() {
        return PostgresTestSupport.estBaseTestDisponible();
    }

    @AfterEach
    void verifierInvariantsApresChaqueTest() {
        assertEconomieInvariante();
    }

    private void assertEconomieInvariante() {
        TokenController.BilanResponse bilan = tokenController.bilan();
        assertThat(bilan.masseConstante())
            .as("La masse monétaire totale (banque + séquestre + utilisateurs) doit rester strictement égale à GENESIS")
            .isTrue();
        assertThat(bilan.portefeuillesIncoherents())
            .as("Aucun portefeuille ne doit diverger de la somme de ses mouvements dans le registre")
            .isZero();
        assertThat(bilan.coherent()).isTrue();
        assertThat(bilan.banque() + bilan.sequestre() + bilan.utilisateurs())
            .isEqualTo(bilan.reserveInitiale());

        Integer soldesNegatifs = jdbc.queryForObject(
            "SELECT COUNT(*) FROM \"Portefeuille\" WHERE nbr_de_token < 0", Integer.class);
        assertThat(soldesNegatifs).as("Aucun portefeuille ne peut avoir un solde négatif").isZero();
    }

    private Utilisateur creerEtudiant(int soldeCible) {
        int mat = SEQ.incrementAndGet();
        Utilisateur u = utilisateurService.inscrire(new Utilisateur(
            mat, "Test" + mat, "Etudiant", "MotDePasseTest123!", mat + "@ecam.be", 0));
        if (soldeCible > 20) {
            tokenService.creer(u.idPortefeuille(), soldeCible - 20, "DOTATION_INITIALE");
        }
        return u;
    }

    private int solde(Utilisateur u) {
        return portefeuilleRepo.trouverParId(u.idPortefeuille()).orElseThrow().nbrDeToken();
    }

    private long soldeSequestre() {
        return portefeuilleRepo.soldeParType("SEQUESTRE");
    }

    private long soldeBanque() {
        return portefeuilleRepo.soldeParType("BANQUE");
    }

    @Test
    @DisplayName("Immuabilité : UPDATE et DELETE sur Mouvement_token sont bloqués par PostgreSQL")
    void registreMouvementsEstStrictementImmuable() {
        Integer idMouvement = jdbc.queryForObject(
            "SELECT id_mouvement FROM \"Mouvement_token\" LIMIT 1", Integer.class);
        assertThat(idMouvement).isNotNull();

        assertThatThrownBy(() ->
            jdbc.update("UPDATE \"Mouvement_token\" SET montant = 999999 WHERE id_mouvement = ?", idMouvement))
            .isInstanceOf(DataAccessException.class);

        assertThatThrownBy(() ->
            jdbc.update("DELETE FROM \"Mouvement_token\" WHERE id_mouvement = ?", idMouvement))
            .isInstanceOf(DataAccessException.class);
    }

    @Test
    @DisplayName("Rollback : un achat avec solde insuffisant n'altère ni l'offre, ni les soldes, ni le registre")
    void achatSoldeInsuffisantRollbackProprement() {
        Utilisateur vendeur = creerEtudiant(20);
        Utilisateur acheteurPauvre = creerEtudiant(20);
        int idOffre = offreRepo.creer(vendeur.idMatriculeEcam(), new OffreRequest("PC portable", "Test", 80));

        long mouvementsAvant = jdbc.queryForObject("SELECT COUNT(*) FROM \"Mouvement_token\"", Long.class);

        assertThatThrownBy(() -> marketplaceService.acheter(acheteurPauvre.idMatriculeEcam(), idOffre))
            .isInstanceOf(ResponseStatusException.class)
            .extracting(e -> ((ResponseStatusException) e).getStatusCode())
            .isEqualTo(HttpStatus.BAD_REQUEST);

        Offre offreApres = offreRepo.trouverParId(idOffre).orElseThrow();
        assertThat(offreApres.disponible()).isTrue();
        assertThat(solde(acheteurPauvre)).isEqualTo(20);
        assertThat(solde(vendeur)).isEqualTo(20);

        long mouvementsApres = jdbc.queryForObject("SELECT COUNT(*) FROM \"Mouvement_token\"", Long.class);
        assertThat(mouvementsApres).isEqualTo(mouvementsAvant);
    }

    @Test
    @DisplayName("Marketplace : cycle achat + double validation exact au STK près (avec taxe 5 %)")
    void cycleAchatDoubleValidationExact() {
        Utilisateur vendeur = creerEtudiant(20);
        Utilisateur acheteur = creerEtudiant(100);
        int idOffre = offreRepo.creer(vendeur.idMatriculeEcam(), new OffreRequest("Casque audio", "Propre", 40));

        long banqueAvant = soldeBanque();
        long sequestreAvant = soldeSequestre();

        int idTx = marketplaceService.acheter(acheteur.idMatriculeEcam(), idOffre);
        assertThat(solde(acheteur)).isEqualTo(60);
        assertThat(solde(vendeur)).isEqualTo(20);
        assertThat(soldeSequestre()).isEqualTo(sequestreAvant + 40);

        // 1re validation : aucun paiement ne doit encore être libéré
        marketplaceService.validerTransaction(acheteur.idMatriculeEcam(), idTx);
        assertThat(solde(vendeur)).isEqualTo(20);
        assertThat(soldeSequestre()).isEqualTo(sequestreAvant + 40);

        // 2e validation : vendeur reçoit 38 STK (40 - 5 % = 38), banque reçoit 2 STK, séquestre retombe à son niveau initial
        marketplaceService.validerTransaction(vendeur.idMatriculeEcam(), idTx);
        assertThat(solde(acheteur)).isEqualTo(60);
        assertThat(solde(vendeur)).isEqualTo(58);
        assertThat(soldeBanque()).isEqualTo(banqueAvant + 2);
        assertThat(soldeSequestre()).isEqualTo(sequestreAvant);
    }

    @Test
    @DisplayName("Annulation : remboursement intégral, offre remise en ligne et rejet de toute action ultérieure")
    void annulationRembourseEtBloqueActionsUlterieures() {
        Utilisateur vendeur = creerEtudiant(20);
        Utilisateur acheteur = creerEtudiant(100);
        int idOffre = offreRepo.creer(vendeur.idMatriculeEcam(), new OffreRequest("Livre algo", "Neuf", 40));

        long sequestreAvant = soldeSequestre();
        int idTx = marketplaceService.acheter(acheteur.idMatriculeEcam(), idOffre);
        assertThat(solde(acheteur)).isEqualTo(60);

        marketplaceService.annulerTransaction(acheteur.idMatriculeEcam(), idTx);

        assertThat(solde(acheteur)).isEqualTo(100);
        assertThat(solde(vendeur)).isEqualTo(20);
        assertThat(soldeSequestre()).isEqualTo(sequestreAvant);
        assertThat(offreRepo.trouverParId(idOffre).orElseThrow().disponible()).isTrue();

        // Impossible de re-annuler ou de valider après annulation
        assertThatThrownBy(() -> marketplaceService.annulerTransaction(vendeur.idMatriculeEcam(), idTx))
            .isInstanceOf(ResponseStatusException.class)
            .extracting(e -> ((ResponseStatusException) e).getStatusCode())
            .isEqualTo(HttpStatus.CONFLICT);

        assertThatThrownBy(() -> marketplaceService.validerTransaction(vendeur.idMatriculeEcam(), idTx))
            .isInstanceOf(ResponseStatusException.class)
            .extracting(e -> ((ResponseStatusException) e).getStatusCode())
            .isEqualTo(HttpStatus.CONFLICT);

        assertThat(solde(acheteur)).isEqualTo(100);
        assertThat(solde(vendeur)).isEqualTo(20);
    }

    @Test
    @DisplayName("Concurrence : 10 acheteurs simultanés sur la même offre -> exactement 1 gagnant, 9 conflits")
    void concurrenceDixAcheteursSimultanes() throws Exception {
        Utilisateur vendeur = creerEtudiant(20);
        int idOffre = offreRepo.creer(vendeur.idMatriculeEcam(), new OffreRequest("Article rare", "Unique", 30));

        List<Utilisateur> acheteurs = new ArrayList<>();
        for (int i = 0; i < 10; i++) {
            acheteurs.add(creerEtudiant(50));
        }

        long sequestreAvant = soldeSequestre();
        ExecutorService pool = Executors.newFixedThreadPool(10);
        CountDownLatch depart = new CountDownLatch(1);
        List<Future<Boolean>> resultats = new ArrayList<>();

        try {
            for (Utilisateur acheteur : acheteurs) {
                resultats.add(pool.submit(() -> {
                    depart.await();
                    try {
                        marketplaceService.acheter(acheteur.idMatriculeEcam(), idOffre);
                        return true;
                    } catch (ResponseStatusException e) {
                        assertThat(e.getStatusCode()).isEqualTo(HttpStatus.CONFLICT);
                        return false;
                    }
                }));
            }
            depart.countDown();

            long nbSucces = 0;
            for (Future<Boolean> f : resultats) {
                if (f.get()) nbSucces++;
            }
            assertThat(nbSucces).as("Exactement un seul acheteur doit obtenir l'article").isEqualTo(1);
        } finally {
            pool.shutdownNow();
        }

        long nbDebites = acheteurs.stream().filter(a -> solde(a) == 20).count();
        long nbIntacts = acheteurs.stream().filter(a -> solde(a) == 50).count();
        assertThat(nbDebites).isEqualTo(1);
        assertThat(nbIntacts).isEqualTo(9);
        assertThat(soldeSequestre()).isEqualTo(sequestreAvant + 30);
    }

    @Test
    @DisplayName("Concurrence : Annulation vs Validation finale simultanées -> une seule passe, jamais les deux")
    void concurrenceAnnulationContreValidation() throws Exception {
        Utilisateur vendeur = creerEtudiant(20);
        Utilisateur acheteur = creerEtudiant(100);
        int idOffre = offreRepo.creer(vendeur.idMatriculeEcam(), new OffreRequest("Arduino", "Complet", 40));

        long sequestreAvant = soldeSequestre();
        int idTx = marketplaceService.acheter(acheteur.idMatriculeEcam(), idOffre);
        marketplaceService.validerTransaction(acheteur.idMatriculeEcam(), idTx);

        ExecutorService pool = Executors.newFixedThreadPool(2);
        CountDownLatch depart = new CountDownLatch(1);

        try {
            Future<String> tAnnuler = pool.submit(() -> {
                depart.await();
                try {
                    marketplaceService.annulerTransaction(acheteur.idMatriculeEcam(), idTx);
                    return "ANNULEE";
                } catch (ResponseStatusException e) {
                    return "ECHEC";
                }
            });

            Future<String> tValider = pool.submit(() -> {
                depart.await();
                try {
                    marketplaceService.validerTransaction(vendeur.idMatriculeEcam(), idTx);
                    return "VALIDEE";
                } catch (ResponseStatusException e) {
                    return "ECHEC";
                }
            });

            depart.countDown();
            String resAnnuler = tAnnuler.get();
            String resValider = tValider.get();

            // Exactement l'une des deux opérations doit réussir
            assertThat(List.of(resAnnuler, resValider))
                .filteredOn(s -> !s.equals("ECHEC"))
                .hasSize(1);

            assertThat(soldeSequestre()).isEqualTo(sequestreAvant);
            if ("ANNULEE".equals(resAnnuler)) {
                assertThat(solde(acheteur)).isEqualTo(100);
                assertThat(solde(vendeur)).isEqualTo(20);
            } else {
                assertThat(solde(acheteur)).isEqualTo(60);
                assertThat(solde(vendeur)).isEqualTo(58);
            }
        } finally {
            pool.shutdownNow();
        }
    }

    @Test
    @DisplayName("Stress test en chaîne : ventes, annulations, tutorats, forum et érosion gardent la masse à 1 000 000 STK")
    void stressTestEnChaineConserveMasseConstante() {
        Utilisateur alice = creerEtudiant(200);
        Utilisateur bob = creerEtudiant(200);
        Utilisateur chloe = creerEtudiant(200);
        int idMatiere = matiereRepo.lister().get(0).idMatiere();

        // 1. 3 ventes marketplace validées + 2 annulées
        for (int i = 0; i < 5; i++) {
            int idOffre = offreRepo.creer(alice.idMatriculeEcam(), new OffreRequest("Item " + i, "Desc", 20 + i * 5));
            int idTx = marketplaceService.acheter(bob.idMatriculeEcam(), idOffre);
            if (i % 2 == 0) {
                marketplaceService.validerTransaction(bob.idMatriculeEcam(), idTx);
                marketplaceService.validerTransaction(alice.idMatriculeEcam(), idTx);
            } else {
                marketplaceService.annulerTransaction(bob.idMatriculeEcam(), idTx);
            }
        }

        // 2. 2 séances tutorat (1 validée, 1 annulée)
        int s1 = tutoratService.publier(chloe.idMatriculeEcam(),
            new SeanceRequest("Maths", 30, LocalDateTime.now().plusDays(2), 60, idMatiere));
        tutoratService.reserver(alice.idMatriculeEcam(), s1);
        tutoratService.terminer(chloe.idMatriculeEcam(), s1);
        tutoratService.valider(alice.idMatriculeEcam(), s1);

        int s2 = tutoratService.publier(chloe.idMatriculeEcam(),
            new SeanceRequest("Physique", 25, LocalDateTime.now().plusDays(3), 60, idMatiere));
        tutoratService.reserver(bob.idMatriculeEcam(), s2);
        tutoratService.annuler(bob.idMatriculeEcam(), s2);

        // 3. Forum : réponse + acceptation (+5 STK)
        int idPost = postRepo.creer(new PostForum(0, "Question test", "Comment faire ?", null, alice.idMatriculeEcam()));
        int idReponse = forumService.repondre(bob.idMatriculeEcam(), idPost, "Voici la réponse.");
        forumService.accepterReponse(alice.idMatriculeEcam(), idReponse);

        // 4. Érosion mensuelle sur les 3 comptes
        LocalDate dateDue = LocalDate.now();
        tokenService.eroder(alice.idPortefeuille(), dateDue);
        tokenService.eroder(bob.idPortefeuille(), dateDue);
        tokenService.eroder(chloe.idPortefeuille(), dateDue);

        // L'invariant global est vérifié automatiquement aussi par @AfterEach
        assertEconomieInvariante();
    }
}
