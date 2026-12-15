package com.studhub.backend.economy;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.time.LocalDate;
import java.util.Optional;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

@ExtendWith(MockitoExtension.class)
@DisplayName("TokenService — règles comptables et conservation des STK")
class TokenServiceTest {

    private static final int ID_BANQUE = 1;
    private static final int ID_SEQUESTRE = 2;
    private static final int ID_ACHETEUR = 10;
    private static final int ID_VENDEUR = 20;

    @Mock
    private PortefeuilleRepository portefeuilleRepo;

    @Mock
    private MouvementTokenRepository mouvementRepo;

    @InjectMocks
    private TokenService service;

    @BeforeEach
    void setupPortefeuillesSysteme() {
        lenient().when(portefeuilleRepo.idParType("BANQUE")).thenReturn(ID_BANQUE);
        lenient().when(portefeuilleRepo.idParType("SEQUESTRE")).thenReturn(ID_SEQUESTRE);
    }

    @Test
    @DisplayName("calculerCommission : 0 sous 10 STK, 5 % avec minimum 1 STK à partir de 10 STK")
    void calculerCommissionRespecteSeuilEtTaux() {
        assertThat(service.calculerCommission(0)).isZero();
        assertThat(service.calculerCommission(9)).isZero();
        assertThat(service.calculerCommission(10)).isEqualTo(1);
        assertThat(service.calculerCommission(20)).isEqualTo(1);
        assertThat(service.calculerCommission(100)).isEqualTo(5);
        assertThat(service.calculerCommission(250)).isEqualTo(12);
    }

    @Test
    @DisplayName("transferer : somme créditée (destinataire + banque) exactement égale au montant débité")
    void transfererConserveMasseExacteAvecCommission() {
        when(portefeuilleRepo.debiter(ID_ACHETEUR, 95)).thenReturn(true);
        when(portefeuilleRepo.debiter(ID_ACHETEUR, 5)).thenReturn(true);

        service.transferer(ID_ACHETEUR, ID_VENDEUR, 100, "ACHAT_COURS");

        verify(portefeuilleRepo).debiter(ID_ACHETEUR, 95);
        verify(portefeuilleRepo).crediter(ID_VENDEUR, 95);
        verify(mouvementRepo).enregistrer(95, "ACHAT_COURS", ID_ACHETEUR, ID_VENDEUR, null, null);

        verify(portefeuilleRepo).debiter(ID_ACHETEUR, 5);
        verify(portefeuilleRepo).crediter(ID_BANQUE, 5);
        verify(mouvementRepo).enregistrer(5, "COMMISSION", ID_ACHETEUR, ID_BANQUE, null, null);
    }

    @Test
    @DisplayName("transferer : sans commission sous le seuil, aucune ligne COMMISSION")
    void transfererSansCommissionSousSeuil() {
        when(portefeuilleRepo.debiter(ID_ACHETEUR, 8)).thenReturn(true);

        service.transferer(ID_ACHETEUR, ID_VENDEUR, 8, "ACHAT_COURS");

        verify(portefeuilleRepo).crediter(ID_VENDEUR, 8);
        verify(portefeuilleRepo, never()).crediter(ID_BANQUE, 0);
        verify(mouvementRepo).enregistrer(8, "ACHAT_COURS", ID_ACHETEUR, ID_VENDEUR, null, null);
    }

    @Test
    @DisplayName("transferer : refuse montant <= 0 ou transfert vers soi-même sans aucun mouvement")
    void transfererRefuseParametresInvalides() {
        assertThatThrownBy(() -> service.transferer(ID_ACHETEUR, ID_VENDEUR, 0, "ACHAT_COURS"))
            .isInstanceOf(ResponseStatusException.class)
            .extracting(e -> ((ResponseStatusException) e).getStatusCode())
            .isEqualTo(HttpStatus.BAD_REQUEST);

        assertThatThrownBy(() -> service.transferer(ID_ACHETEUR, ID_ACHETEUR, 20, "ACHAT_COURS"))
            .isInstanceOf(ResponseStatusException.class)
            .extracting(e -> ((ResponseStatusException) e).getStatusCode())
            .isEqualTo(HttpStatus.BAD_REQUEST);

        verify(portefeuilleRepo, never()).debiter(anyInt(), anyInt());
        verify(portefeuilleRepo, never()).crediter(anyInt(), anyInt());
        verify(mouvementRepo, never()).enregistrer(anyInt(), anyString(), anyInt(), anyInt(), any(), any());
    }

    @Test
    @DisplayName("transferer : solde insuffisant n'effectue ni crédit ni écriture dans le registre")
    void transfererSoldeInsuffisantNeCreeAucunMouvement() {
        when(portefeuilleRepo.debiter(ID_ACHETEUR, 95)).thenReturn(false);

        assertThatThrownBy(() -> service.transferer(ID_ACHETEUR, ID_VENDEUR, 100, "ACHAT_COURS"))
            .isInstanceOf(ResponseStatusException.class)
            .extracting(e -> ((ResponseStatusException) e).getStatusCode())
            .isEqualTo(HttpStatus.BAD_REQUEST);

        verify(portefeuilleRepo, never()).crediter(anyInt(), anyInt());
        verify(mouvementRepo, never()).enregistrer(anyInt(), anyString(), anyInt(), anyInt(), any(), any());
    }

    @Test
    @DisplayName("libererMarketplace : transfère (montant - taxe) au vendeur et la taxe à la banque")
    void libererMarketplaceConserveMasseExacte() {
        when(mouvementRepo.montantEnSequestreMarketplace(42, ID_SEQUESTRE)).thenReturn(40);
        when(portefeuilleRepo.debiter(ID_SEQUESTRE, 38)).thenReturn(true);
        when(portefeuilleRepo.debiter(ID_SEQUESTRE, 2)).thenReturn(true);

        service.libererMarketplace(42, ID_VENDEUR);

        verify(portefeuilleRepo).crediter(ID_VENDEUR, 38);
        verify(mouvementRepo).enregistrer(38, "MARKETPLACE", ID_SEQUESTRE, ID_VENDEUR, null, 42);
        verify(portefeuilleRepo).crediter(ID_BANQUE, 2);
        verify(mouvementRepo).enregistrer(2, "COMMISSION", ID_SEQUESTRE, ID_BANQUE, null, 42);
    }

    @Test
    @DisplayName("libererMarketplace / rembourserMarketplace : échoue en 409 si le séquestre est déjà vide (anti-double paiement/remboursement)")
    void libererOuRembourserSequestreVideEchoue() {
        when(mouvementRepo.montantEnSequestreMarketplace(42, ID_SEQUESTRE)).thenReturn(0);

        assertThatThrownBy(() -> service.libererMarketplace(42, ID_VENDEUR))
            .isInstanceOf(ResponseStatusException.class)
            .extracting(e -> ((ResponseStatusException) e).getStatusCode())
            .isEqualTo(HttpStatus.CONFLICT);

        assertThatThrownBy(() -> service.rembourserMarketplace(42, ID_ACHETEUR))
            .isInstanceOf(ResponseStatusException.class)
            .extracting(e -> ((ResponseStatusException) e).getStatusCode())
            .isEqualTo(HttpStatus.CONFLICT);

        verify(portefeuilleRepo, never()).crediter(anyInt(), anyInt());
        verify(mouvementRepo, never()).enregistrer(anyInt(), anyString(), anyInt(), anyInt(), any(), any());
    }

    @Test
    @DisplayName("rembourserMarketplace : renvoie l'intégralité du séquestre à l'acheteur sans taxe")
    void rembourserMarketplaceSansTaxe() {
        when(mouvementRepo.montantEnSequestreMarketplace(42, ID_SEQUESTRE)).thenReturn(40);
        when(portefeuilleRepo.debiter(ID_SEQUESTRE, 40)).thenReturn(true);

        service.rembourserMarketplace(42, ID_ACHETEUR);

        verify(portefeuilleRepo).crediter(ID_ACHETEUR, 40);
        verify(portefeuilleRepo, never()).crediter(ID_BANQUE, 40);
        verify(mouvementRepo).enregistrer(40, "MARKETPLACE_REMBOURSE", ID_SEQUESTRE, ID_ACHETEUR, null, 42);
    }

    @Test
    @DisplayName("liberer / rembourser tutorat : refuse si séquestre vide")
    void tutoratSequestreVideEchoue() {
        when(mouvementRepo.montantEnSequestre(7, ID_SEQUESTRE)).thenReturn(0);

        assertThatThrownBy(() -> service.liberer(7, ID_VENDEUR))
            .isInstanceOf(ResponseStatusException.class)
            .extracting(e -> ((ResponseStatusException) e).getStatusCode())
            .isEqualTo(HttpStatus.CONFLICT);

        assertThatThrownBy(() -> service.rembourser(7, ID_ACHETEUR))
            .isInstanceOf(ResponseStatusException.class)
            .extracting(e -> ((ResponseStatusException) e).getStatusCode())
            .isEqualTo(HttpStatus.CONFLICT);

        verify(portefeuilleRepo, never()).crediter(anyInt(), anyInt());
    }

    @Test
    @DisplayName("eroder : prélève 2 % vers la banque et met à jour la date d'érosion")
    void eroderPreleveVersBanque() {
        LocalDate dateDue = LocalDate.of(2026, 12, 1);
        when(portefeuilleRepo.trouverParId(ID_ACHETEUR)).thenReturn(Optional.of(new Portefeuille(ID_ACHETEUR, 250)));
        when(portefeuilleRepo.debiter(ID_ACHETEUR, 5)).thenReturn(true);

        int preleve = service.eroder(ID_ACHETEUR, dateDue);

        assertThat(preleve).isEqualTo(5);
        verify(portefeuilleRepo).crediter(ID_BANQUE, 5);
        verify(mouvementRepo).enregistrer(5, "EROSION", ID_ACHETEUR, ID_BANQUE, null, null);
        verify(portefeuilleRepo).marquerErosion(ID_ACHETEUR, dateDue);
    }

    @Test
    @DisplayName("eroder : solde trop faible (< 50 STK) prélève 0 sans créer de mouvement")
    void eroderSoldeFaibleNeCreePasDeMouvement() {
        LocalDate dateDue = LocalDate.of(2026, 12, 1);
        when(portefeuilleRepo.trouverParId(ID_ACHETEUR)).thenReturn(Optional.of(new Portefeuille(ID_ACHETEUR, 20)));

        int preleve = service.eroder(ID_ACHETEUR, dateDue);

        assertThat(preleve).isZero();
        verify(portefeuilleRepo, never()).debiter(anyInt(), anyInt());
        verify(mouvementRepo, never()).enregistrer(anyInt(), anyString(), anyInt(), anyInt(), any(), any());
        verify(portefeuilleRepo).marquerErosion(ID_ACHETEUR, dateDue);
    }
}
