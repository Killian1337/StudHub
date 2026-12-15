package com.studhub.backend.notification;

import java.time.LocalDateTime;

public record Notification(
    int idNotification,
    int idDestinataire,
    String type,
    String titre,
    String message,
    String ciblePage,
    boolean lu,
    LocalDateTime dateCreation
) {}
