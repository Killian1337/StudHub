package com.studhub.backend.economy;

import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import com.studhub.backend.utilisateur.ErosionDue;
import com.studhub.backend.utilisateur.PortefeuilleRepository;

@Component
public class ErosionScheduler {

    private final PortefeuilleRepository portefeuilleRepo;
    private final TokenService tokenService;

    public ErosionScheduler(PortefeuilleRepository portefeuilleRepo, TokenService tokenService) {
        this.portefeuilleRepo = portefeuilleRepo;
        this.tokenService = tokenService;
    }

    // Tous les jours à 3h du matin (modifiable dans application.properties)
    @Scheduled(cron = "${studhub.erosion.cron:0 0 3 * * *}")
    public void lancer() {
        for (ErosionDue due : portefeuilleRepo.erosionsDues()) {
            try {
                int detruits = tokenService.eroder(due.idPortefeuille(), due.dateDue());
                if (detruits > 0) {
                    System.out.println("[Erosion] Portefeuille " + due.idPortefeuille() + " : -" + detruits + " STK");
                }
            } catch (Exception e) {
                // un portefeuille en erreur ne doit pas bloquer les autres
                System.err.println("[Erosion] Échec pour le portefeuille " + due.idPortefeuille() + " : " + e.getMessage());
            }
        }
    }
}