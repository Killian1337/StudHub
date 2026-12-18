package com.studhub.backend.integration;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.time.LocalDateTime;
import java.time.temporal.ChronoUnit;
import java.util.Base64;
import java.util.concurrent.ThreadLocalRandom;
import java.util.concurrent.atomic.AtomicInteger;

import javax.crypto.SecretKey;
import javax.crypto.spec.SecretKeySpec;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIf;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.JwsHeader;
import org.springframework.security.oauth2.jwt.JwtClaimsSet;
import org.springframework.security.oauth2.jwt.JwtEncoderParameters;
import org.springframework.security.oauth2.jwt.NimbusJwtEncoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import com.nimbusds.jose.jwk.source.ImmutableSecret;
import com.studhub.backend.auth.JwtService;
import com.studhub.backend.cours.MatiereRepository;
import com.studhub.backend.economy.TokenService;
import com.studhub.backend.marketplace.MarketplaceService;
import com.studhub.backend.marketplace.OffreRepository;
import com.studhub.backend.marketplace.OffreRequest;
import com.studhub.backend.messagerie.Conversation;
import com.studhub.backend.messagerie.MessagerieService;
import com.studhub.backend.tutorat.SeanceRequest;
import com.studhub.backend.tutorat.TutoratService;
import com.studhub.backend.utilisateur.Utilisateur;
import com.studhub.backend.utilisateur.UtilisateurService;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@EnabledIf("estBaseTestDisponible")
@DisplayName("Tests de sécurité HTTP & Authentification JWT (MockMvc + Spring Security + PostgreSQL)")
class SecuriteAuthIntegrationTest {

    private static final AtomicInteger SEQ = new AtomicInteger(ThreadLocalRandom.current().nextInt(700_000, 950_000));

    @Autowired private MockMvc mockMvc;
    @Autowired private JdbcTemplate jdbc;
    @Autowired private UtilisateurService utilisateurService;
    @Autowired private TokenService tokenService;
    @Autowired private JwtService jwtService;
    @Autowired private OffreRepository offreRepo;
    @Autowired private MarketplaceService marketplaceService;
    @Autowired private MessagerieService messagerieService;
    @Autowired private TutoratService tutoratService;
    @Autowired private MatiereRepository matiereRepo;

    @Value("${studhub.jwt.secret}")
    private String jwtSecret;

    static boolean estBaseTestDisponible() {
        return PostgresTestSupport.estBaseTestDisponible();
    }

    private Utilisateur creerEtudiant(int solde) {
        int mat = SEQ.incrementAndGet();
        Utilisateur u = utilisateurService.inscrire(new Utilisateur(
            mat, "Secu" + mat, "Alice", "SuperSecret2026!", mat + "@ecam.be", 0));
        if (solde > 20) {
            tokenService.creer(u.idPortefeuille(), solde - 20, "DOTATION_INITIALE");
        }
        return u;
    }

    private String bearer(Utilisateur u) {
        return "Bearer " + jwtService.generer(u.idMatriculeEcam());
    }

    @Test
    @DisplayName("Inscription & Connexion : BCrypt en base, motDePasse jamais exposé en JSON, doublons bloqués (409)")
    void inscriptionConnexionEtProtectionMotDePasse() throws Exception {
        int mat = SEQ.incrementAndGet();
        String email = mat + "@ecam.be";
        String bodyInscription = """
            {
              "idMatriculeEcam": %d,
              "nom": "Dupont",
              "prenom": "Clara",
              "motDePasse": "MotDePasseFort123!",
              "adresseMailEcam": "%s",
              "idPortefeuille": 0
            }
            """.formatted(mat, email);

        // 1. Inscription réussie sans exposer le champ motDePasse
        mockMvc.perform(post("/api/utilisateurs/inscription")
                .contentType(MediaType.APPLICATION_JSON)
                .content(bodyInscription))
            .andExpect(status().isCreated())
            .andExpect(jsonPath("$.idMatriculeEcam").value(mat))
            .andExpect(jsonPath("$.motDePasse").doesNotExist());

        // 2. Mot de passe bien haché en BCrypt en base (jamais en clair)
        String hashEnBase = jdbc.queryForObject(
            "SELECT mot_de_passe FROM \"Utilisateur\" WHERE id_matricule_ecam = ?", String.class, mat);
        assertThat(hashEnBase).isNotEqualTo("MotDePasseFort123!").startsWith("$2");

        // 3. Doublon email ou matricule refusé en 409
        mockMvc.perform(post("/api/utilisateurs/inscription")
                .contentType(MediaType.APPLICATION_JSON)
                .content(bodyInscription))
            .andExpect(status().isConflict());

        // 4. Mauvais mot de passe -> 401
        mockMvc.perform(post("/api/utilisateurs/connexion")
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                    {"email":"%s","motDePasse":"FauxMdp!"}
                    """.formatted(email)))
            .andExpect(status().isUnauthorized());

        // 5. Connexion valide -> renvoie un vrai JWT utilisable sur /moi
        MvcResult loginResult = mockMvc.perform(post("/api/utilisateurs/connexion")
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                    {"email":"%s","motDePasse":"MotDePasseFort123!"}
                    """.formatted(email)))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.token").isNotEmpty())
            .andExpect(jsonPath("$.matricule").value(mat))
            .andReturn();

        String json = loginResult.getResponse().getContentAsString();
        String token = json.replaceAll(".*\"token\":\"([^\"]+)\".*", "$1");

        mockMvc.perform(get("/api/utilisateurs/moi")
                .header("Authorization", "Bearer " + token))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.idMatriculeEcam").value(mat))
            .andExpect(jsonPath("$.motDePasse").doesNotExist());
    }

    @Test
    @DisplayName("Routes protégées : accès visiteur sans token refusé en 401 (y compris profils vendeurs & tuteurs)")
    void routesPriveesRefusentLesVisiteurs() throws Exception {
        Utilisateur u = creerEtudiant(20);

        // Route publique autorisée
        mockMvc.perform(get("/api/marketplace/offres"))
            .andExpect(status().isOk());

        // Toutes les routes sensibles doivent renvoyer 401 sans JWT
        mockMvc.perform(get("/api/utilisateurs/moi")).andExpect(status().isUnauthorized());
        mockMvc.perform(get("/api/tokens/solde")).andExpect(status().isUnauthorized());
        mockMvc.perform(get("/api/tokens/historique")).andExpect(status().isUnauthorized());
        mockMvc.perform(get("/api/marketplace/vendeurs/" + u.idMatriculeEcam())).andExpect(status().isUnauthorized());
        mockMvc.perform(get("/api/tutorat/tuteurs/" + u.idMatriculeEcam())).andExpect(status().isUnauthorized());
        mockMvc.perform(get("/api/conversations")).andExpect(status().isUnauthorized());
        mockMvc.perform(get("/api/notifications")).andExpect(status().isUnauthorized());
        mockMvc.perform(delete("/api/marketplace/offres/1")).andExpect(status().isUnauthorized());
    }

    @Test
    @DisplayName("Attaques JWT : token malformé, expiré, falsifié ou signé avec une mauvaise clé tous rejetés (401)")
    void attaquesJwtRejeteesEn401() throws Exception {
        Utilisateur u = creerEtudiant(20);

        // 1. Token malformé
        mockMvc.perform(get("/api/tokens/solde").header("Authorization", "Bearer pas.un.jwt"))
            .andExpect(status().isUnauthorized());

        // 2. Token expiré (signé avec la vraie clé mais expiré depuis 5 min)
        SecretKey vraieCle = new SecretKeySpec(jwtSecret.getBytes(StandardCharsets.UTF_8), "HmacSHA256");
        Instant passe = Instant.now().minus(10, ChronoUnit.MINUTES);
        JwtClaimsSet expiredClaims = JwtClaimsSet.builder()
            .issuer("studhub")
            .issuedAt(passe)
            .expiresAt(passe.plus(5, ChronoUnit.MINUTES))
            .subject(String.valueOf(u.idMatriculeEcam()))
            .build();
        String tokenExpire = new NimbusJwtEncoder(new ImmutableSecret<>(vraieCle))
            .encode(JwtEncoderParameters.from(JwsHeader.with(MacAlgorithm.HS256).build(), expiredClaims))
            .getTokenValue();
        mockMvc.perform(get("/api/tokens/solde").header("Authorization", "Bearer " + tokenExpire))
            .andExpect(status().isUnauthorized());

        // 3. Token forgé avec une autre clé secrète
        SecretKey fausseCle = new SecretKeySpec(
            "cle-attaquant-pirate-totalement-fausse-32-chars!!".getBytes(StandardCharsets.UTF_8), "HmacSHA256");
        String tokenForge = new JwtService(new NimbusJwtEncoder(new ImmutableSecret<>(fausseCle)), 60)
            .generer(u.idMatriculeEcam());
        mockMvc.perform(get("/api/tokens/solde").header("Authorization", "Bearer " + tokenForge))
            .andExpect(status().isUnauthorized());

        // 4. Token authentique dont le payload "sub" a été trafiqué
        String[] parts = jwtService.generer(u.idMatriculeEcam()).split("\\.");
        String payload = new String(Base64.getUrlDecoder().decode(parts[1]), StandardCharsets.UTF_8);
        String payloadTrafique = payload.replace(String.valueOf(u.idMatriculeEcam()), "21001");
        String tokenTrafique = parts[0] + "."
            + Base64.getUrlEncoder().withoutPadding().encodeToString(payloadTrafique.getBytes(StandardCharsets.UTF_8))
            + "." + parts[2];
        mockMvc.perform(get("/api/tokens/solde").header("Authorization", "Bearer " + tokenTrafique))
            .andExpect(status().isUnauthorized());
    }

    @Test
    @DisplayName("Contrôle d'accès inter-utilisateurs (anti-IDOR) : un tiers authentifié reçoit 403 sur les ressources d'autrui")
    void controleAccesInterUtilisateursBloqueUsurpation() throws Exception {
        Utilisateur vendeur = creerEtudiant(50);
        Utilisateur acheteur = creerEtudiant(100);
        Utilisateur intrus = creerEtudiant(100);

        int idOffre = offreRepo.creer(vendeur.idMatriculeEcam(), new OffreRequest("Casque", "Neuf", 30));

        // 1. L'intrus ne peut ni supprimer ni modifier l'offre du vendeur
        mockMvc.perform(delete("/api/marketplace/offres/" + idOffre)
                .header("Authorization", bearer(intrus)))
            .andExpect(status().isForbidden());

        mockMvc.perform(multipart("/api/marketplace/offres/" + idOffre)
                .with(req -> {
                    req.setMethod("PUT");
                    return req;
                })
                .param("titre", "Piraté")
                .param("description", "Hack")
                .param("prix", "1")
                .header("Authorization", bearer(intrus)))
            .andExpect(status().isForbidden());

        // 2. Conversation entre acheteur et vendeur : l'intrus ne peut ni lire ni écrire dedans
        Conversation conv = messagerieService.contacter(acheteur.idMatriculeEcam(), idOffre, null);
        mockMvc.perform(get("/api/conversations/" + conv.idConversation() + "/messages")
                .header("Authorization", bearer(intrus)))
            .andExpect(status().isForbidden());
        mockMvc.perform(post("/api/conversations/" + conv.idConversation() + "/messages")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"contenu\":\"Espionnage\"}")
                .header("Authorization", bearer(intrus)))
            .andExpect(status().isForbidden());

        // 3. Transaction marketplace entre acheteur et vendeur : l'intrus ne peut ni valider, ni annuler, ni noter
        int idTx = marketplaceService.acheter(acheteur.idMatriculeEcam(), idOffre);
        mockMvc.perform(post("/api/marketplace/transactions/" + idTx + "/valider")
                .header("Authorization", bearer(intrus)))
            .andExpect(status().isForbidden());
        mockMvc.perform(post("/api/marketplace/transactions/" + idTx + "/annuler")
                .header("Authorization", bearer(intrus)))
            .andExpect(status().isForbidden());
        mockMvc.perform(post("/api/marketplace/transactions/" + idTx + "/noter")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"note\":1,\"commentaire\":\"Faux avis\"}")
                .header("Authorization", bearer(intrus)))
            .andExpect(status().isForbidden());

        // 4. Séance de tutorat du vendeur : l'intrus ne peut pas la terminer ni la modifier
        int idMatiere = matiereRepo.lister().get(0).idMatiere();
        int idSeance = tutoratService.publier(vendeur.idMatriculeEcam(),
            new SeanceRequest("Cours privé", 25, LocalDateTime.now().plusDays(2), 60, idMatiere));
        mockMvc.perform(post("/api/tutorat/seances/" + idSeance + "/terminer")
                .header("Authorization", bearer(intrus)))
            .andExpect(status().isForbidden());
    }

    @Test
    @DisplayName("Confidentialité : profil vendeur & tuteur exposent Prénom N. mais jamais l'email ni le nom complet")
    void confidentialiteProfilsPublics() throws Exception {
        Utilisateur vendeur = creerEtudiant(20);
        Utilisateur lecteur = creerEtudiant(20);

        String reponseVendeur = mockMvc.perform(get("/api/marketplace/vendeurs/" + vendeur.idMatriculeEcam())
                .header("Authorization", bearer(lecteur)))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.nomAffiche").value("Alice S."))
            .andReturn().getResponse().getContentAsString();

        assertThat(reponseVendeur)
            .doesNotContain(vendeur.adresseMailEcam())
            .doesNotContain(vendeur.nom())
            .doesNotContain("SuperSecret2026!");

        String reponseTuteur = mockMvc.perform(get("/api/tutorat/tuteurs/" + vendeur.idMatriculeEcam())
                .header("Authorization", bearer(lecteur)))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.nomAffiche").value("Alice S."))
            .andReturn().getResponse().getContentAsString();

        assertThat(reponseTuteur)
            .doesNotContain(vendeur.adresseMailEcam())
            .doesNotContain(vendeur.nom())
            .doesNotContain("SuperSecret2026!");
    }
}
