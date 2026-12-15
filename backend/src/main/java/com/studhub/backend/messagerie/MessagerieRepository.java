package com.studhub.backend.messagerie;

import java.sql.Array;
import java.util.List;
import java.util.Optional;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

import com.studhub.backend.utilisateur.Utilisateur;

@Repository
public class MessagerieRepository {

    private final JdbcTemplate jdbc;

    public MessagerieRepository(JdbcTemplate jdbc) { this.jdbc = jdbc; }

    public Optional<Integer> vendeurDeOffre(int idOffre) {
        return jdbc.query("SELECT id_matricule_ecam FROM \"Offres_marketplace\" WHERE id_offre = ?",
            (rs, i) -> rs.getInt(1), idOffre).stream().findFirst();
    }

    public Conversation trouverOuCreer(int idOffre, int idAcheteur) {
        jdbc.update("""
            INSERT INTO "Conversation" (id_offre, id_acheteur) VALUES (?, ?)
            ON CONFLICT (id_offre, id_acheteur) DO NOTHING""", idOffre, idAcheteur);
        return jdbc.queryForObject("""
            SELECT id_conversation, id_offre, id_acheteur, date_creation
            FROM "Conversation" WHERE id_offre = ? AND id_acheteur = ?""",
            (rs, i) -> new Conversation(rs.getInt(1), rs.getInt(2), rs.getInt(3),
                rs.getTimestamp(4).toLocalDateTime()), idOffre, idAcheteur);
    }

    public Optional<Conversation> trouverParId(int idConversation) {
        return jdbc.query("""
            SELECT id_conversation, id_offre, id_acheteur, date_creation
            FROM "Conversation" WHERE id_conversation = ?""",
            (rs, i) -> new Conversation(rs.getInt(1), rs.getInt(2), rs.getInt(3),
                rs.getTimestamp(4).toLocalDateTime()), idConversation).stream().findFirst();
    }

    public List<ConversationResumeResponse> listerPour(int matricule) {
        return jdbc.query("""
            SELECT c.id_conversation, c.id_offre, o.titre, o.id_matricule_ecam, c.id_acheteur,
              (SELECT m.contenu FROM "Message_conversation" m
                 WHERE m.id_conversation = c.id_conversation
                 ORDER BY m.date_envoi DESC, m.id_message DESC LIMIT 1),
              (SELECT count(*) FROM "Message_conversation" m
                 WHERE m.id_conversation = c.id_conversation
                   AND m.id_expediteur <> ? AND NOT m.lu),
              uv.prenom, uv.nom, ua.prenom, ua.nom, o.images
            FROM "Conversation" c
            JOIN "Offres_marketplace" o ON o.id_offre = c.id_offre
            JOIN "Utilisateur" uv ON uv.id_matricule_ecam = o.id_matricule_ecam
            JOIN "Utilisateur" ua ON ua.id_matricule_ecam = c.id_acheteur
            WHERE c.id_acheteur = ? OR o.id_matricule_ecam = ?
            ORDER BY COALESCE(
              (SELECT MAX(m.date_envoi) FROM "Message_conversation" m WHERE m.id_conversation = c.id_conversation),
              c.date_creation
            ) DESC, c.id_conversation DESC""",
            (rs, i) -> {
                int idVendeur = rs.getInt(4);
                int idAcheteur = rs.getInt(5);
                String imageOffre = null;
                Array sqlArray = rs.getArray(12);
                if (sqlArray != null) {
                    Object raw = sqlArray.getArray();
                    if (raw instanceof String[] arr && arr.length > 0) {
                        imageOffre = arr[0];
                    }
                }
                return new ConversationResumeResponse(
                    rs.getInt(1),
                    rs.getInt(2),
                    rs.getString(3),
                    idVendeur,
                    idAcheteur,
                    rs.getString(6),
                    rs.getInt(7),
                    Utilisateur.nomAffiche(rs.getString(8), rs.getString(9), idVendeur),
                    Utilisateur.nomAffiche(rs.getString(10), rs.getString(11), idAcheteur),
                    imageOffre);
            },
            matricule, matricule, matricule);
    }

    public List<Message> messages(int idConversation) {
        return jdbc.query("""
            SELECT id_message, id_conversation, id_expediteur, contenu, date_envoi, lu
            FROM "Message_conversation" WHERE id_conversation = ?
            ORDER BY date_envoi, id_message""",
            (rs, i) -> new Message(rs.getInt(1), rs.getInt(2), rs.getInt(3), rs.getString(4),
                rs.getTimestamp(5).toLocalDateTime(), rs.getBoolean(6)), idConversation);
    }

    public void ajouterMessage(int idConversation, int idExpediteur, String contenu) {
        jdbc.update("""
            INSERT INTO "Message_conversation" (id_conversation, id_expediteur, contenu)
            VALUES (?, ?, ?)""", idConversation, idExpediteur, contenu);
    }

    public void marquerLus(int idConversation, int lecteur) {
        jdbc.update("""
            UPDATE "Message_conversation" SET lu = true
            WHERE id_conversation = ? AND id_expediteur <> ? AND NOT lu""", idConversation, lecteur);
    }
}