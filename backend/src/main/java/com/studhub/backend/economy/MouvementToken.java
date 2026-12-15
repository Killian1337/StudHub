package com.studhub.backend.economy;

import java.time.LocalDateTime;

public record MouvementToken(
    int idMouvement,
    int montant,
    String motif,
    LocalDateTime dateMouvement,
    String statut,
    Integer idPortefeuilleEmetteur,
    Integer idPortefeuilleDestinataire,
    String emetteurNom,
    String destinataireNom,
    String detail,
    String categorie
) {}