package com.studhub.backend.marketplace;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import com.studhub.backend.economy.TokenService;
import com.studhub.backend.notification.NotificationService;
import com.studhub.backend.utilisateur.Utilisateur;
import com.studhub.backend.utilisateur.UtilisateurRepository;

@ExtendWith(MockitoExtension.class)
@DisplayName("MarketplaceService — règles d'achat, double validation, annulation et avis")
class MarketplaceServiceTest {

    private static final int MAT_VENDEUR = 21001;
    private static final int MAT_ACHETEUR = 21002;
    private static final int MAT_TIERS = 21003;

    @Mock private OffreRepository offreRepo;
    @Mock private TransactionMarketplaceRepository transactionRepo;
    @Mock private AvisMarketplaceRepository avisRepo;
    @Mock private UtilisateurRepository utilisateurRepo;
    @Mock private TokenService tokenService;
    @Mock private StockageImageService stockageImage;
    @Mock private NotificationService notificationService;

    @InjectMocks
    private MarketplaceService service;

    private static Utilisateur user(int matricule, int idPortefeuille) {
        return new Utilisateur(matricule, "Nom" + matricule, "Prenom", "hash", matricule + "@ecam.be", idPortefeuille);
    }

    private static Offre offre(int id, int vendeur, int prix, boolean disponible) {
        return new Offre(id, "Calculatrice", "Bon état", prix, disponible, LocalDateTime.now(),
            vendeur, "Prenom N.", null, 0, "Électronique", "Bon état", List.of("img.jpg"));
    }

    private static TransactionMarketplace tx(int id, String statut, boolean valAcheteur, boolean valVendeur) {
        return new TransactionMarketplace(id, LocalDateTime.now(), 30, statut, 100, MAT_ACHETEUR,
            null, null, valAcheteur, valVendeur, MAT_VENDEUR, "Calculatrice", "img.jpg", "Prenom N.", "Vendeur V.");
    }

    @Test
    @DisplayName("acheter : interdit d'acheter sa propre offre sans débiter aucun STK")
    void acheterPropreOffreInterdit() {
        when(offreRepo.trouverParId(100)).thenReturn(Optional.of(offre(100, MAT_VENDEUR, 30, true)));

        assertThatThrownBy(() -> service.acheter(MAT_VENDEUR, 100))
            .isInstanceOf(ResponseStatusException.class)
            .extracting(e -> ((ResponseStatusException) e).getStatusCode())
            .isEqualTo(HttpStatus.BAD_REQUEST);

        verify(offreRepo, never()).marquerIndisponible(anyInt());
        verify(tokenService, never()).bloquerMarketplace(anyInt(), anyInt(), anyInt());
    }

    @Test
    @DisplayName("acheter : si l'offre vient d'être prise par un autre (concurrence), 409 et zéro token débité")
    void acheterOffreDejaReserveeNeDebitePas() {
        when(offreRepo.trouverParId(100)).thenReturn(Optional.of(offre(100, MAT_VENDEUR, 30, true)));
        when(utilisateurRepo.trouverParMatricule(MAT_ACHETEUR)).thenReturn(Optional.of(user(MAT_ACHETEUR, 12)));
        when(utilisateurRepo.trouverParMatricule(MAT_VENDEUR)).thenReturn(Optional.of(user(MAT_VENDEUR, 11)));
        when(offreRepo.marquerIndisponible(100)).thenReturn(false);

        assertThatThrownBy(() -> service.acheter(MAT_ACHETEUR, 100))
            .isInstanceOf(ResponseStatusException.class)
            .extracting(e -> ((ResponseStatusException) e).getStatusCode())
            .isEqualTo(HttpStatus.CONFLICT);

        verify(transactionRepo, never()).enregistrer(anyInt(), anyInt(), anyInt(), anyString());
        verify(tokenService, never()).bloquerMarketplace(anyInt(), anyInt(), anyInt());
    }

    @Test
    @DisplayName("validerTransaction : 1re validation enregistre la confirmation mais NE verse PAS les STK")
    void premiereValidationNeLiberePasLesFonds() {
        when(transactionRepo.trouverParId(50)).thenReturn(Optional.of(tx(50, "EN_SEQUESTRE", false, false)));
        when(transactionRepo.marquerValideAcheteur(50)).thenReturn(true);
        when(transactionRepo.finaliserSiDoubleValidation(50)).thenReturn(false);

        String message = service.validerTransaction(MAT_ACHETEUR, 50);

        assertThat(message).contains("en attente");
        verify(tokenService, never()).libererMarketplace(anyInt(), anyInt());
    }

    @Test
    @DisplayName("validerTransaction : 2e validation finalise et verse les STK au vendeur exactement 1 fois")
    void secondeValidationLibereLesFonds() {
        when(transactionRepo.trouverParId(50)).thenReturn(Optional.of(tx(50, "EN_SEQUESTRE", true, false)));
        when(transactionRepo.marquerValideVendeur(50)).thenReturn(true);
        when(transactionRepo.finaliserSiDoubleValidation(50)).thenReturn(true);
        when(utilisateurRepo.trouverParMatricule(MAT_VENDEUR)).thenReturn(Optional.of(user(MAT_VENDEUR, 11)));

        String message = service.validerTransaction(MAT_VENDEUR, 50);

        assertThat(message).contains("versé au vendeur");
        verify(tokenService).libererMarketplace(50, 11);
    }

    @Test
    @DisplayName("validerTransaction : refusé (409) si déjà annulée ou validée — aucun paiement possible après annulation")
    void validationImpossibleApresAnnulation() {
        when(transactionRepo.trouverParId(50)).thenReturn(Optional.of(tx(50, "ANNULEE", false, false)));

        assertThatThrownBy(() -> service.validerTransaction(MAT_VENDEUR, 50))
            .isInstanceOf(ResponseStatusException.class)
            .extracting(e -> ((ResponseStatusException) e).getStatusCode())
            .isEqualTo(HttpStatus.CONFLICT);

        verify(tokenService, never()).libererMarketplace(anyInt(), anyInt());
    }

    @Test
    @DisplayName("annulerTransaction : rembourse l'acheteur et remet l'annonce en ligne")
    void annulerRembourseEtRemetDisponible() {
        when(transactionRepo.trouverParId(50)).thenReturn(Optional.of(tx(50, "EN_SEQUESTRE", false, false)));
        when(transactionRepo.annulerSiEnSequestre(50)).thenReturn(true);
        when(utilisateurRepo.trouverParMatricule(MAT_ACHETEUR)).thenReturn(Optional.of(user(MAT_ACHETEUR, 12)));

        service.annulerTransaction(MAT_ACHETEUR, 50);

        verify(tokenService).rembourserMarketplace(50, 12);
        verify(offreRepo).marquerDisponible(100);
        verify(tokenService, never()).libererMarketplace(anyInt(), anyInt());
    }

    @Test
    @DisplayName("annulerTransaction : 2e annulation ou annulation par un tiers rejetée sans aucun remboursement")
    void annulerParTiersOuDejaAnnuleeRejete() {
        when(transactionRepo.trouverParId(50)).thenReturn(Optional.of(tx(50, "EN_SEQUESTRE", false, false)));

        assertThatThrownBy(() -> service.annulerTransaction(MAT_TIERS, 50))
            .isInstanceOf(ResponseStatusException.class)
            .extracting(e -> ((ResponseStatusException) e).getStatusCode())
            .isEqualTo(HttpStatus.FORBIDDEN);

        when(transactionRepo.annulerSiEnSequestre(50)).thenReturn(false);
        assertThatThrownBy(() -> service.annulerTransaction(MAT_ACHETEUR, 50))
            .isInstanceOf(ResponseStatusException.class)
            .extracting(e -> ((ResponseStatusException) e).getStatusCode())
            .isEqualTo(HttpStatus.CONFLICT);

        verify(tokenService, never()).rembourserMarketplace(anyInt(), anyInt());
        verify(offreRepo, never()).marquerDisponible(anyInt());
    }

    @Test
    @DisplayName("noterTransaction : strictement réservé à l'acheteur sur une vente VALIDE")
    void noterStrictementReserveAcheteurSurVenteValidee() {
        when(transactionRepo.trouverParId(50)).thenReturn(Optional.of(tx(50, "EN_SEQUESTRE", false, false)));

        assertThatThrownBy(() -> service.noterTransaction(MAT_TIERS, 50, 5, "Top"))
            .isInstanceOf(ResponseStatusException.class)
            .extracting(e -> ((ResponseStatusException) e).getStatusCode())
            .isEqualTo(HttpStatus.FORBIDDEN);

        assertThatThrownBy(() -> service.noterTransaction(MAT_ACHETEUR, 50, 5, "Top"))
            .isInstanceOf(ResponseStatusException.class)
            .extracting(e -> ((ResponseStatusException) e).getStatusCode())
            .isEqualTo(HttpStatus.BAD_REQUEST);

        verify(avisRepo, never()).creer(anyInt(), anyInt(), anyInt(), anyInt(), anyString());
    }
}
