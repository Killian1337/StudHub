package com.studhub.backend.economy;

import java.util.List;

import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import com.studhub.backend.utilisateur.Portefeuille;
import com.studhub.backend.utilisateur.PortefeuilleRepository;
import com.studhub.backend.utilisateur.Utilisateur;
import com.studhub.backend.utilisateur.UtilisateurRepository;

@RestController
@RequestMapping("/api/tokens")
public class TokenController {

    public record SoldeResponse(int solde) {}

    public record BilanResponse(long reserveInitiale, long banque, long sequestre, long utilisateurs,
                                boolean masseConstante, long portefeuillesIncoherents, boolean coherent) {}

    private final UtilisateurRepository utilisateurRepo;
    private final PortefeuilleRepository portefeuilleRepo;
    private final MouvementTokenRepository mouvementRepo;

    public TokenController(UtilisateurRepository utilisateurRepo,
                           PortefeuilleRepository portefeuilleRepo,
                           MouvementTokenRepository mouvementRepo) {
        this.utilisateurRepo = utilisateurRepo;
        this.portefeuilleRepo = portefeuilleRepo;
        this.mouvementRepo = mouvementRepo;
    }

    private Utilisateur courant(Jwt jwt) {
        return utilisateurRepo.trouverParMatricule(Integer.parseInt(jwt.getSubject()))
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Utilisateur introuvable"));
    }

    /** Solde de l'utilisateur connecté. */
    @GetMapping("/solde")
    public SoldeResponse solde(@AuthenticationPrincipal Jwt jwt) {
        Portefeuille p = portefeuilleRepo.trouverParId(courant(jwt).idPortefeuille())
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Portefeuille introuvable"));
        return new SoldeResponse(p.nbrDeToken());
    }

    /** Historique des mouvements de l'utilisateur connecté. */
    @GetMapping("/historique")
    public List<MouvementToken> historique(@AuthenticationPrincipal Jwt jwt) {
        return mouvementRepo.historique(courant(jwt).idPortefeuille());
    }

    /** Bilan de l'économie : la masse de tokens est-elle constante et le registre cohérent ? */
    @GetMapping("/bilan")
    public BilanResponse bilan() {
        long reserve = mouvementRepo.reserveInitiale();
        long banque = portefeuilleRepo.soldeParType("BANQUE");
        long sequestre = portefeuilleRepo.soldeParType("SEQUESTRE");
        long utilisateurs = portefeuilleRepo.soldeParType("UTILISATEUR");
        long incoherents = mouvementRepo.portefeuillesIncoherents();
        boolean masseConstante = banque + sequestre + utilisateurs == reserve;
        return new BilanResponse(reserve, banque, sequestre, utilisateurs,
                                 masseConstante, incoherents, masseConstante && incoherents == 0);
    }
}