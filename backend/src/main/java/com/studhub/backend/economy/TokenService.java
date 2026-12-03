package com.studhub.backend.economy;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import com.studhub.backend.utilisateur.PortefeuilleRepository;

@Service
public class TokenService {

    private final PortefeuilleRepository portefeuilleRepo;
    private final MouvementTokenRepository mouvementRepo;

    public TokenService(PortefeuilleRepository portefeuilleRepo,
                        MouvementTokenRepository mouvementRepo) {
        this.portefeuilleRepo = portefeuilleRepo;
        this.mouvementRepo = mouvementRepo;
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
        if (!portefeuilleRepo.debiter(idEmetteur, montant)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Solde insuffisant");
        }
        portefeuilleRepo.crediter(idDestinataire, montant);
        mouvementRepo.enregistrer(montant, motif, "VALIDE", idEmetteur, idDestinataire);
    }

    /** Crée des tokens (gain de la plateforme : upload validé, parrainage...). */
    @Transactional
    public void creer(int idDestinataire, int montant, String motif) {
        portefeuilleRepo.crediter(idDestinataire, montant);
        mouvementRepo.enregistrer(montant, motif, "VALIDE", null, idDestinataire);
    }
}