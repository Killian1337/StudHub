package com.studhub.backend.economy;

import java.time.LocalDate;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import com.studhub.backend.utilisateur.Portefeuille;
import com.studhub.backend.utilisateur.PortefeuilleRepository;

@Service
public class TokenService {

    public static final int SEUIL_COMMISSION = 10;
    public static final int TAUX_COMMISSION_POURCENT = 5;
    public static final int TAUX_EROSION_POURCENT = 2;
    public static final int SEUIL_EROSION = 0;

    private final PortefeuilleRepository portefeuilleRepo;
    private final MouvementTokenRepository mouvementRepo;

    public TokenService(PortefeuilleRepository portefeuilleRepo,
                        MouvementTokenRepository mouvementRepo) {
        this.portefeuilleRepo = portefeuilleRepo;
        this.mouvementRepo = mouvementRepo;
    }

    private int banque() { return portefeuilleRepo.idParType("BANQUE"); }
    private int sequestre() { return portefeuilleRepo.idParType("SEQUESTRE"); }

    /** Seule porte d'entrée pour déplacer des tokens : débit, crédit et ligne du registre. */
    private void deplacer(int de, int vers, int montant, String motif, Integer idSeance, Integer idTransaction) {
        if (!portefeuilleRepo.debiter(de, montant)) {
            if (de == banque()) {
                throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "Réserve de la banque épuisée");
            }
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Solde insuffisant");
        }
        portefeuilleRepo.crediter(vers, montant);
        mouvementRepo.enregistrer(montant, motif, de, vers, idSeance, idTransaction);
    }

    /** Commission : 0 sous le seuil, sinon 5 % (minimum 1). */
    public int calculerCommission(int montant) {
        if (montant < SEUIL_COMMISSION) return 0;
        return Math.max(1, montant * TAUX_COMMISSION_POURCENT / 100);
    }

    /** Transfert entre deux utilisateurs : le destinataire reçoit le montant moins la commission, qui va à la banque. */
    @Transactional
    public void transferer(int idEmetteur, int idDestinataire, int montant, String motif) {
        if (montant <= 0) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Montant invalide");
        }
        if (idEmetteur == idDestinataire) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Transfert vers soi-même impossible");
        }
        int commission = calculerCommission(montant);
        deplacer(idEmetteur, idDestinataire, montant - commission, motif, null, null);
        if (commission > 0) {
            deplacer(idEmetteur, banque(), commission, "COMMISSION", null, null);
        }
    }

    /** Gain versé par la banque (solde de départ, réponse acceptée...). */
    @Transactional
    public void creer(int idDestinataire, int montant, String motif) {
        if (montant <= 0) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Montant invalide");
        }
        deplacer(banque(), idDestinataire, montant, motif, null, null);
    }

    /** Place les tokens d'un étudiant en séquestre pour une séance de tutorat. */
    @Transactional
    public void bloquer(int idPortefeuilleEtudiant, int montant, int idSeance) {
        if (montant <= 0) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Montant invalide");
        }
        deplacer(idPortefeuilleEtudiant, sequestre(), montant, "TUTORAT_BLOQUE", idSeance, null);
    }

    /** Verse le séquestre de la séance au tuteur, la commission va à la banque. */
    @Transactional
    public void liberer(int idSeance, int idPortefeuilleTuteur) {
        int montant = mouvementRepo.montantEnSequestre(idSeance, sequestre());
        if (montant <= 0) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Aucun montant en séquestre pour cette séance");
        }
        int commission = calculerCommission(montant);
        deplacer(sequestre(), idPortefeuilleTuteur, montant - commission, "TUTORAT", idSeance, null);
        if (commission > 0) {
            deplacer(sequestre(), banque(), commission, "COMMISSION", idSeance, null);
        }
    }

    /** Rend le séquestre de la séance à l'étudiant. */
    @Transactional
    public void rembourser(int idSeance, int idPortefeuilleEtudiant) {
        int montant = mouvementRepo.montantEnSequestre(idSeance, sequestre());
        if (montant <= 0) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Aucun montant en séquestre pour cette séance");
        }
        deplacer(sequestre(), idPortefeuilleEtudiant, montant, "TUTORAT_REMBOURSE", idSeance, null);
    }

    /** Place les tokens d'un acheteur en séquestre pour une transaction marketplace. */
    @Transactional
    public void bloquerMarketplace(int idPortefeuilleAcheteur, int montant, int idTransaction) {
        if (montant <= 0) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Montant invalide");
        }
        deplacer(idPortefeuilleAcheteur, sequestre(), montant, "MARKETPLACE_BLOQUE", null, idTransaction);
    }

    /** Verse le séquestre d'une vente marketplace au vendeur après double confirmation (commission vers la banque). */
    @Transactional
    public void libererMarketplace(int idTransaction, int idPortefeuilleVendeur) {
        int montant = mouvementRepo.montantEnSequestreMarketplace(idTransaction, sequestre());
        if (montant <= 0) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Aucun montant en séquestre pour cette transaction");
        }
        int commission = calculerCommission(montant);
        deplacer(sequestre(), idPortefeuilleVendeur, montant - commission, "MARKETPLACE", null, idTransaction);
        if (commission > 0) {
            deplacer(sequestre(), banque(), commission, "COMMISSION", null, idTransaction);
        }
    }

    /** Rembourse intégralement le séquestre d'une transaction marketplace annulée à l'acheteur. */
    @Transactional
    public void rembourserMarketplace(int idTransaction, int idPortefeuilleAcheteur) {
        int montant = mouvementRepo.montantEnSequestreMarketplace(idTransaction, sequestre());
        if (montant <= 0) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Aucun montant en séquestre pour cette transaction");
        }
        deplacer(sequestre(), idPortefeuilleAcheteur, montant, "MARKETPLACE_REMBOURSE", null, idTransaction);
    }

    /** Érosion mensuelle : le prélèvement retourne à la banque. Renvoie le nombre de tokens prélevés. */
    @Transactional
    public int eroder(int idPortefeuille, LocalDate dateDue) {
        Portefeuille p = portefeuilleRepo.trouverParId(idPortefeuille)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Portefeuille introuvable"));

        int base = p.nbrDeToken() - SEUIL_EROSION;
        int prelevement = base > 0 ? base * TAUX_EROSION_POURCENT / 100 : 0;

        if (prelevement > 0) {
            deplacer(idPortefeuille, banque(), prelevement, "EROSION", null, null);
        }
        portefeuilleRepo.marquerErosion(idPortefeuille, dateDue);
        return prelevement;
    }
}