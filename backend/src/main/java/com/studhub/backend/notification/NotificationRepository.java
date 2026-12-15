package com.studhub.backend.notification;

import java.util.List;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.stereotype.Repository;

@Repository
public class NotificationRepository {

    private static final RowMapper<Notification> MAPPER = (rs, n) -> new Notification(
        rs.getInt("id_notification"),
        rs.getInt("id_destinataire"),
        rs.getString("type"),
        rs.getString("titre"),
        rs.getString("message"),
        rs.getString("cible_page"),
        rs.getBoolean("lu"),
        rs.getTimestamp("date_creation").toLocalDateTime());

    private final JdbcTemplate jdbc;

    public NotificationRepository(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    public void creer(int idDestinataire, String type, String titre, String message, String ciblePage) {
        jdbc.update(
            "INSERT INTO \"Notification\" (id_destinataire, type, titre, message, cible_page) " +
            "VALUES (?, ?, ?, ?, ?)",
            idDestinataire, type, titre, message, ciblePage);
    }

    public List<Notification> listerParDestinataire(int idDestinataire, int limite) {
        return jdbc.query(
            "SELECT id_notification, id_destinataire, type, titre, message, cible_page, lu, date_creation " +
            "FROM \"Notification\" " +
            "WHERE id_destinataire = ? " +
            "ORDER BY date_creation DESC, id_notification DESC " +
            "LIMIT ?",
            MAPPER, idDestinataire, limite);
    }

    public int compterNonLues(int idDestinataire) {
        Integer n = jdbc.queryForObject(
            "SELECT COUNT(*) FROM \"Notification\" WHERE id_destinataire = ? AND lu = false",
            Integer.class, idDestinataire);
        return n == null ? 0 : n;
    }

    public boolean marquerLue(int idNotification, int idDestinataire) {
        return jdbc.update(
            "UPDATE \"Notification\" SET lu = true " +
            "WHERE id_notification = ? AND id_destinataire = ? AND lu = false",
            idNotification, idDestinataire) == 1;
    }

    public void marquerToutesLues(int idDestinataire) {
        jdbc.update(
            "UPDATE \"Notification\" SET lu = true WHERE id_destinataire = ? AND lu = false",
            idDestinataire);
    }
}
