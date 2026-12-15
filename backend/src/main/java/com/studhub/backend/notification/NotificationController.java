package com.studhub.backend.notification;

import java.util.List;
import java.util.Map;

import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/notifications")
public class NotificationController {

    private final NotificationService service;

    public NotificationController(NotificationService service) {
        this.service = service;
    }

    private static int matricule(Jwt jwt) {
        return Integer.parseInt(jwt.getSubject());
    }

    @GetMapping
    public List<Notification> lister(@AuthenticationPrincipal Jwt jwt) {
        return service.lister(matricule(jwt));
    }

    @GetMapping("/non-lues/count")
    public Map<String, Integer> compterNonLues(@AuthenticationPrincipal Jwt jwt) {
        return Map.of("nonLues", service.compterNonLues(matricule(jwt)));
    }

    @PostMapping("/{id}/lire")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void marquerLue(@PathVariable int id, @AuthenticationPrincipal Jwt jwt) {
        service.marquerLue(id, matricule(jwt));
    }

    @PostMapping("/lire-tout")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void marquerToutesLues(@AuthenticationPrincipal Jwt jwt) {
        service.marquerToutesLues(matricule(jwt));
    }
}
