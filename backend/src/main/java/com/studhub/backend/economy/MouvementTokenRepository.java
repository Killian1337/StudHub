package com.studhub.backend.economy;

import java.util.List;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

import com.studhub.backend.utilisateur.Utilisateur;

@Repository
public class MouvementTokenRepository {

    private final JdbcTemplate jdbc;

    public MouvementTokenRepository(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    /** Ajoute une ligne au registre. Le registre ne se modifie jamais : on n'y fait que des INSERT. */
    public void enregistrer(int montant, String motif, int idEmetteur, int idDestinataire,
                            Integer idSeance, Integer idTransaction) {
        jdbc.update(
            "INSERT INTO \"Mouvement_token\" (montant, motif, date_mouvement, statut, " +
            "id_portefeuille_emetteur, id_portefeuille_destinataire, id_seance, id_transaction) " +
            "VALUES (?, ?, now(), 'VALIDE', ?, ?, ?, ?)",
            montant, motif, idEmetteur, idDestinataire, idSeance, idTransaction);
    }

    private static String formaterPortefeuille(String type, String prenom, String nom, Integer matricule) {
        if ("BANQUE".equals(type) || "SEQUESTRE".equals(type)) return "StudHub";
        return Utilisateur.nomAffiche(prenom, nom, matricule);
    }

    private static String categoriePourMotif(String motif) {
        if (motif == null) return "Autre";
        return switch (motif) {
            case "ACHAT_OFFRE", "MARKETPLACE_BLOQUE", "MARKETPLACE", "MARKETPLACE_REMBOURSE" -> "Marketplace";
            case "TUTORAT_BLOQUE", "TUTORAT", "TUTORAT_REMBOURSE" -> "Tutorat";
            case "ACHAT_COURS", "RECOMPENSE_COURS" -> "Cours";
            case "REPONSE_ACCEPTEE" -> "Forum";
            case "COMMISSION" -> "Taxe";
            case "EROSION" -> "Érosion";
            case "DOTATION_INITIALE", "GENESIS" -> "Bienvenue";
            default -> "Autre";
        };
    }

    public List<MouvementToken> historique(int idPortefeuille) {
        return jdbc.query(
            "SELECT m.id_mouvement, m.montant, m.motif, m.date_mouvement, m.statut, " +
            "  m.id_portefeuille_emetteur, m.id_portefeuille_destinataire, " +
            "  pe.type AS emetteur_type, ue.prenom AS emetteur_prenom, ue.nom AS emetteur_nom, ue.id_matricule_ecam AS emetteur_mat, " +
            "  pd.type AS dest_type, ud.prenom AS dest_prenom, ud.nom AS dest_nom, ud.id_matricule_ecam AS dest_mat, " +
            "  o.titre AS offre_titre, tx.montant AS tx_montant, " +
            "  uv.prenom AS vendeur_prenom, uv.nom AS vendeur_nom, uv.id_matricule_ecam AS vendeur_mat, " +
            "  ua.prenom AS acheteur_prenom, ua.nom AS acheteur_nom, ua.id_matricule_ecam AS acheteur_mat, " +
            "  s.description AS seance_desc, s.prix_seance AS seance_prix, mat.nom_matiere AS seance_matiere, " +
            "  ut.prenom AS tuteur_prenom, ut.nom AS tuteur_nom, ut.id_matricule_ecam AS tuteur_mat, " +
            "  us.prenom AS etudiant_prenom, us.nom AS etudiant_nom, us.id_matricule_ecam AS etudiant_mat " +
            "FROM \"Mouvement_token\" m " +
            "LEFT JOIN \"Portefeuille\" pe ON pe.id_portefeuille = m.id_portefeuille_emetteur " +
            "LEFT JOIN \"Utilisateur\" ue ON ue.id_portefeuille = pe.id_portefeuille " +
            "LEFT JOIN \"Portefeuille\" pd ON pd.id_portefeuille = m.id_portefeuille_destinataire " +
            "LEFT JOIN \"Utilisateur\" ud ON ud.id_portefeuille = pd.id_portefeuille " +
            "LEFT JOIN \"Enregistrement_marketplace\" tx ON tx.id_transaction = m.id_transaction " +
            "LEFT JOIN \"Offres_marketplace\" o ON o.id_offre = tx.id_offre " +
            "LEFT JOIN \"Utilisateur\" uv ON uv.id_matricule_ecam = o.id_matricule_ecam " +
            "LEFT JOIN \"Utilisateur\" ua ON ua.id_matricule_ecam = tx.id_matricule_ecam " +
            "LEFT JOIN \"Seance_tutorat\" s ON s.id_seance = m.id_seance " +
            "LEFT JOIN \"Matieres\" mat ON mat.id_matiere = s.id_matiere " +
            "LEFT JOIN \"Utilisateur\" ut ON ut.id_matricule_ecam = s.id_tuteur " +
            "LEFT JOIN \"Utilisateur\" us ON us.id_matricule_ecam = s.id_etudiant " +
            "WHERE m.id_portefeuille_emetteur = ? OR m.id_portefeuille_destinataire = ? " +
            "ORDER BY m.date_mouvement DESC, m.id_mouvement DESC",
            (rs, n) -> {
                String motif = rs.getString("motif");
                Integer idEmet = (Integer) rs.getObject("id_portefeuille_emetteur");
                Integer idDest = (Integer) rs.getObject("id_portefeuille_destinataire");
                String emetteurNom = formaterPortefeuille(
                    rs.getString("emetteur_type"),
                    rs.getString("emetteur_prenom"),
                    rs.getString("emetteur_nom"),
                    (Integer) rs.getObject("emetteur_mat"));
                String destinataireNom = formaterPortefeuille(
                    rs.getString("dest_type"),
                    rs.getString("dest_prenom"),
                    rs.getString("dest_nom"),
                    (Integer) rs.getObject("dest_mat"));

                String detail = null;
                String offreTitre = rs.getString("offre_titre");
                String seanceMatiere = rs.getString("seance_matiere");
                String seanceDesc = rs.getString("seance_desc");

                int montant = rs.getInt("montant");
                if (offreTitre != null) {
                    boolean estEntree = idDest != null && idDest == idPortefeuille;
                    String autrePartie = estEntree
                        ? Utilisateur.nomAffiche(rs.getString("acheteur_prenom"), rs.getString("acheteur_nom"), (Integer) rs.getObject("acheteur_mat"))
                        : Utilisateur.nomAffiche(rs.getString("vendeur_prenom"), rs.getString("vendeur_nom"), (Integer) rs.getObject("vendeur_mat"));
                    if ("MARKETPLACE_REMBOURSE".equals(motif)) {
                        autrePartie = Utilisateur.nomAffiche(rs.getString("vendeur_prenom"), rs.getString("vendeur_nom"), (Integer) rs.getObject("vendeur_mat"));
                    }
                    detail = "Article : " + offreTitre + " · avec " + autrePartie;
                    Integer txMontant = (Integer) rs.getObject("tx_montant");
                    if ("MARKETPLACE".equals(motif) && estEntree && txMontant != null && txMontant > montant) {
                        detail += " (taxe 5 % : -" + (txMontant - montant) + " STK)";
                    }
                } else if (seanceMatiere != null || seanceDesc != null) {
                    String sujet = seanceMatiere != null ? seanceMatiere : "Séance";
                    if (seanceDesc != null && !seanceDesc.isBlank()) {
                        sujet += " — " + seanceDesc;
                    }
                    boolean estEntree = idDest != null && idDest == idPortefeuille;
                    String autrePartie = estEntree && !"TUTORAT_REMBOURSE".equals(motif)
                        ? Utilisateur.nomAffiche(rs.getString("etudiant_prenom"), rs.getString("etudiant_nom"), (Integer) rs.getObject("etudiant_mat"))
                        : Utilisateur.nomAffiche(rs.getString("tuteur_prenom"), rs.getString("tuteur_nom"), (Integer) rs.getObject("tuteur_mat"));
                    detail = "Tutorat " + sujet + " · avec " + autrePartie;
                    Integer seancePrix = (Integer) rs.getObject("seance_prix");
                    if ("TUTORAT".equals(motif) && estEntree && seancePrix != null && seancePrix > montant) {
                        detail += " (taxe 5 % : -" + (seancePrix - montant) + " STK)";
                    }
                } else {
                    detail = switch (motif) {
                        case "DOTATION_INITIALE" -> "Bonus de bienvenue StudHub";
                        case "REPONSE_ACCEPTEE" -> "Récompense pour réponse acceptée sur le forum";
                        case "RECOMPENSE_COURS" -> "Récompense qualité (3 votes positifs)";
                        case "EROSION" -> "Érosion mensuelle automatique (2 %)";
                        case "COMMISSION" -> "Taxe de transaction (5 %)";
                        default -> null;
                    };
                }

                return new MouvementToken(
                    rs.getInt("id_mouvement"),
                    montant,
                    motif,
                    rs.getTimestamp("date_mouvement").toLocalDateTime(),
                    rs.getString("statut"),
                    idEmet,
                    idDest,
                    emetteurNom,
                    destinataireNom,
                    detail,
                    categoriePourMotif(motif));
            },
            idPortefeuille, idPortefeuille);
    }

    /** Tokens encore détenus par le séquestre pour une séance (entrées moins sorties). */
    public int montantEnSequestre(int idSeance, int idPortefeuilleSequestre) {
        Integer n = jdbc.queryForObject(
            "SELECT COALESCE(SUM(CASE WHEN id_portefeuille_destinataire = ? THEN montant " +
            "WHEN id_portefeuille_emetteur = ? THEN -montant ELSE 0 END), 0) " +
            "FROM \"Mouvement_token\" WHERE id_seance = ?",
            Integer.class, idPortefeuilleSequestre, idPortefeuilleSequestre, idSeance);
        return n == null ? 0 : n;
    }

    /** Tokens encore détenus par le séquestre pour une transaction marketplace (entrées moins sorties). */
    public int montantEnSequestreMarketplace(int idTransaction, int idPortefeuilleSequestre) {
        Integer n = jdbc.queryForObject(
            "SELECT COALESCE(SUM(CASE WHEN id_portefeuille_destinataire = ? THEN montant " +
            "WHEN id_portefeuille_emetteur = ? THEN -montant ELSE 0 END), 0) " +
            "FROM \"Mouvement_token\" WHERE id_transaction = ?",
            Integer.class, idPortefeuilleSequestre, idPortefeuilleSequestre, idTransaction);
        return n == null ? 0 : n;
    }

    /** Total créé à l'origine (GENESIS). */
    public long reserveInitiale() {
        return jdbc.queryForObject(
            "SELECT COALESCE(SUM(montant), 0) FROM \"Mouvement_token\" WHERE motif = 'GENESIS'",
            Long.class);
    }

    /** Nombre de portefeuilles dont le solde ne correspond pas à la somme de leurs mouvements. */
    public long portefeuillesIncoherents() {
        return jdbc.queryForObject(
            "SELECT COUNT(*) FROM \"Portefeuille\" p WHERE p.nbr_de_token <> " +
            "COALESCE((SELECT SUM(montant) FROM \"Mouvement_token\" WHERE id_portefeuille_destinataire = p.id_portefeuille), 0) - " +
            "COALESCE((SELECT SUM(montant) FROM \"Mouvement_token\" WHERE id_portefeuille_emetteur = p.id_portefeuille), 0)",
            Long.class);
    }
}