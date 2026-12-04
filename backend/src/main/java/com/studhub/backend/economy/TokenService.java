package com.studhub.backend.economy;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import com.studhub.backend.utilisateur.PortefeuilleRepository;

@Service
public class TokenService {

    public static final int SEUIL_COMMISSION = 10;
    public static final int TAUX_COMMISSION_POURCENT = 5;

    private final PortefeuilleRepository portefeuilleRepo;
    private final MouvementTokenRepository mouvementRepo;

    public TokenService(PortefeuilleRepository portefeuilleRepo,
                        MouvementTokenRepository mouvementRepo) {
        this.portefeuilleRepo = portefeuilleRepo;
        this.mouvementRepo = mouvementRepo;
    }

    /** Commission prélevée sur un transfert : 0 sous le seuil, sinon 5 % (minimum 1). */
    public int calculerCommission(int montant) {
        if (montant < SEUIL_COMMISSION) return 0;
        return Math.max(1, montant * TAUX_COMMISSION_POURCENT / 100);
    }

    /** Transfère des tokens d'un portefeuille à un autre et enregistre le mouvement. */
    @Transactional
    public void transferer(int idEmetteur, int idDestinataire, int montant, String motif) {
        if (montant <= 0) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Montant invalide");
        }
        if (idEmetteur == idDestinataire) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Transfert vers soi-même impossible");
        }

        int commission = calculerCommission(montant);

        if (!portefeuilleRepo.debiter(idEmetteur, montant)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Solde insuffisant");
        }
        portefeuilleRepo.crediter(idDestinataire, montant - commission);

        mouvementRepo.enregistrer(montant - commission, motif, "VALIDE", idEmetteur, idDestinataire);
        if (commission > 0) {
            // tokens détruits : pas de destinataire
            mouvementRepo.enregistrer(commission, "COMMISSION", "VALIDE", idEmetteur, null);
        }
    }

    /** Crée des tokens (gain de la plateforme : upload validé, parrainage...). */
    @Transactional
    public void creer(int idDestinataire, int montant, String motif) {
        portefeuilleRepo.crediter(idDestinataire, montant);
        mouvementRepo.enregistrer(montant, motif, "VALIDE", null, idDestinataire);
    }
}