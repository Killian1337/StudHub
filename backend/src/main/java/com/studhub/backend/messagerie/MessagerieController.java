package com.studhub.backend.messagerie;

import java.util.List;

import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import jakarta.validation.Valid;

@RestController
@RequestMapping("/api")
public class MessagerieController {

    private final MessagerieService service;

    public MessagerieController(MessagerieService service) { this.service = service; }

    private static int matricule(Jwt jwt) { return Integer.parseInt(jwt.getSubject()); }

    @PostMapping("/offres/{idOffre}/conversation")
    public Conversation contacter(@PathVariable int idOffre,
                                  @RequestParam(required = false) Integer acheteur,
                                  @AuthenticationPrincipal Jwt jwt) {
        return service.contacter(matricule(jwt), idOffre, acheteur);
    }

    @GetMapping("/conversations")
    public List<ConversationResumeResponse> mesConversations(@AuthenticationPrincipal Jwt jwt) {
        return service.mesConversations(matricule(jwt));
    }

    @GetMapping("/conversations/{id}/messages")
    public List<Message> lire(@PathVariable int id, @AuthenticationPrincipal Jwt jwt) {
        return service.lire(matricule(jwt), id);
    }

    @PostMapping("/conversations/{id}/messages")
    public void envoyer(@PathVariable int id, @Valid @RequestBody MessageRequest req,
                        @AuthenticationPrincipal Jwt jwt) {
        service.envoyer(matricule(jwt), id, req.contenu());
    }
}