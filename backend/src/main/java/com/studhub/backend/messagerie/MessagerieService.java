package com.studhub.backend.messagerie;

import java.util.List;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class MessagerieService {

    private final MessagerieRepository repo;

    public MessagerieService(MessagerieRepository repo) { this.repo = repo; }

    @Transactional
    public Conversation contacter(int matricule, int idOffre, Integer idAcheteurCible) {
        int vendeur = repo.vendeurDeOffre(idOffre)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Offre introuvable"));
        if (vendeur == matricule) {
            if (idAcheteurCible == null || idAcheteurCible == matricule) {
                throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Tu ne peux pas te contacter toi-même");
            }
            return repo.trouverOuCreer(idOffre, idAcheteurCible);
        }
        return repo.trouverOuCreer(idOffre, matricule);
    }

    public List<ConversationResumeResponse> mesConversations(int matricule) {
        return repo.listerPour(matricule);
    }

    @Transactional
    public List<Message> lire(int matricule, int idConversation) {
        verifierParticipant(matricule, idConversation);
        repo.marquerLus(idConversation, matricule);
        return repo.messages(idConversation);
    }

    @Transactional
    public void envoyer(int matricule, int idConversation, String contenu) {
        verifierParticipant(matricule, idConversation);
        repo.ajouterMessage(idConversation, matricule, contenu.trim());
    }

    private void verifierParticipant(int matricule, int idConversation) {
        Conversation c = repo.trouverParId(idConversation)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Conversation introuvable"));
        int vendeur = repo.vendeurDeOffre(c.idOffre())
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Offre introuvable"));
        if (matricule != c.idAcheteur() && matricule != vendeur) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Cette conversation ne te concerne pas");
        }
    }
}