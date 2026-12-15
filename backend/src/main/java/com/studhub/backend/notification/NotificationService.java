package com.studhub.backend.notification;

import java.util.List;

import org.springframework.stereotype.Service;

@Service
public class NotificationService {

    private static final int LIMITE_LISTE = 30;

    private final NotificationRepository repo;

    public NotificationService(NotificationRepository repo) {
        this.repo = repo;
    }

    public void notifier(int idDestinataire, String type, String titre, String message, String ciblePage) {
        repo.creer(idDestinataire, type, titre, message, ciblePage);
    }

    public List<Notification> lister(int idDestinataire) {
        return repo.listerParDestinataire(idDestinataire, LIMITE_LISTE);
    }

    public int compterNonLues(int idDestinataire) {
        return repo.compterNonLues(idDestinataire);
    }

    public void marquerLue(int idNotification, int idDestinataire) {
        repo.marquerLue(idNotification, idDestinataire);
    }

    public void marquerToutesLues(int idDestinataire) {
        repo.marquerToutesLues(idDestinataire);
    }
}
