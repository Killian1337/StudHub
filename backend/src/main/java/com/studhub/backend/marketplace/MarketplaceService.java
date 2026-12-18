package com.studhub.backend.marketplace;

import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

import com.studhub.backend.economy.TokenService;
import com.studhub.backend.notification.NotificationService;
import com.studhub.backend.utilisateur.Utilisateur;
import com.studhub.backend.utilisateur.UtilisateurRepository;

@Service
public class MarketplaceService {

    static final int MIN_IMAGES = 1;
    static final int MAX_IMAGES = 5;

    private record ChampsOffre(String titre, String description, int prix) {}

    private final OffreRepository offreRepo;
    private final TransactionMarketplaceRepository transactionRepo;
    private final AvisMarketplaceRepository avisRepo;
    private final UtilisateurRepository utilisateurRepo;
    private final TokenService tokenService;
    private final StockageImageService stockageImage;
    private final NotificationService notificationService;

    public MarketplaceService(OffreRepository offreRepo, TransactionMarketplaceRepository transactionRepo,
                              AvisMarketplaceRepository avisRepo, UtilisateurRepository utilisateurRepo,
                              TokenService tokenService, StockageImageService stockageImage,
                              NotificationService notificationService) {
        this.offreRepo = offreRepo;
        this.transactionRepo = transactionRepo;
        this.avisRepo = avisRepo;
        this.utilisateurRepo = utilisateurRepo;
        this.tokenService = tokenService;
        this.stockageImage = stockageImage;
        this.notificationService = notificationService;
    }

    @Transactional
    public int acheter(int matriculeAcheteur, int idOffre) {
        Offre offre = offreRepo.trouverParId(idOffre)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Offre introuvable"));

        if (offre.idMatriculeEcam() == matriculeAcheteur) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Impossible d'acheter sa propre offre");
        }

        Utilisateur acheteur = utilisateurRepo.trouverParMatricule(matriculeAcheteur)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Acheteur introuvable"));
        utilisateurRepo.trouverParMatricule(offre.idMatriculeEcam())
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Vendeur introuvable"));

        // Réserve l'offre en premier : un seul acheteur peut réussir
        if (!offreRepo.marquerIndisponible(idOffre)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Offre déjà réservée ou vendue");
        }

        // Crée la transaction en attente de double validation puis bloque les tokens en séquestre.
        // Si le solde est insuffisant, l'exception rollback aussi le marquage et la transaction.
        int idTransaction = transactionRepo.enregistrer(idOffre, matriculeAcheteur, offre.prix(), "EN_SEQUESTRE");
        tokenService.bloquerMarketplace(acheteur.idPortefeuille(), offre.prix(), idTransaction);
        notificationService.notifier(
            offre.idMatriculeEcam(),
            "MARKETPLACE",
            "Nouvelle réservation",
            acheteur.nomAffiche() + " a réservé « " + offre.titre() + " » (" + offre.prix() + " STK). Confirmez la remise dans Mon profil lors de la rencontre.",
            "profile");
        return idTransaction;
    }

    /**
     * Double validation lors de la rencontre : acheteur ET vendeur doivent confirmer.
     * Dès que la 2e partie valide, le séquestre est libéré vers le vendeur (moins la commission banque).
     */
    @Transactional
    public String validerTransaction(int matriculeDemandeur, int idTransaction) {
        TransactionMarketplace tx = transactionRepo.trouverParId(idTransaction)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Transaction introuvable"));

        boolean estAcheteur = tx.idMatriculeEcam() == matriculeDemandeur;
        boolean estVendeur = tx.idVendeur() == matriculeDemandeur;
        if (!estAcheteur && !estVendeur) {
            throw new ResponseStatusException(
                HttpStatus.FORBIDDEN, "Vous n'êtes pas concerné par cette transaction");
        }
        if (!"EN_SEQUESTRE".equals(tx.statut())) {
            throw new ResponseStatusException(
                HttpStatus.CONFLICT, "Cette transaction n'est plus en attente de validation");
        }

        boolean enregistre = estAcheteur
            ? transactionRepo.marquerValideAcheteur(idTransaction)
            : transactionRepo.marquerValideVendeur(idTransaction);
        if (!enregistre) {
            throw new ResponseStatusException(
                HttpStatus.CONFLICT, "Vous avez déjà confirmé cette remise");
        }

        if (transactionRepo.finaliserSiDoubleValidation(idTransaction)) {
            Utilisateur vendeur = utilisateurRepo.trouverParMatricule(tx.idVendeur())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Vendeur introuvable"));
            tokenService.libererMarketplace(idTransaction, vendeur.idPortefeuille());
            notificationService.notifier(
                tx.idVendeur(),
                "MARKETPLACE",
                "Vente finalisée",
                "La remise de « " + tx.titreOffre() + " » est confirmée par les deux parties. Votre paiement a été versé.",
                "wallet");
            notificationService.notifier(
                tx.idMatriculeEcam(),
                "MARKETPLACE",
                "Achat finalisé",
                "Votre achat « " + tx.titreOffre() + " » est confirmé. Vous pouvez maintenant noter le vendeur dans Mon profil.",
                "profile");
            return "Remise confirmée par les deux parties : le paiement a été versé au vendeur";
        }

        int destinataire = estAcheteur ? tx.idVendeur() : tx.idMatriculeEcam();
        String auteur = estAcheteur ? tx.acheteurNomAffiche() : tx.vendeurNomAffiche();
        notificationService.notifier(
            destinataire,
            "MARKETPLACE",
            "Remise confirmée",
            auteur + " a confirmé la remise de « " + tx.titreOffre() + " ». Confirmez à votre tour dans Mon profil.",
            "profile");
        return "Votre validation est enregistrée : en attente de la confirmation de l'autre partie";
    }

    /**
     * Annule une transaction encore en séquestre (par l'acheteur ou le vendeur) :
     * rembourse intégralement l'acheteur et remet l'annonce en ligne.
     */
    @Transactional
    public String annulerTransaction(int matriculeDemandeur, int idTransaction) {
        TransactionMarketplace tx = transactionRepo.trouverParId(idTransaction)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Transaction introuvable"));

        boolean estAcheteur = tx.idMatriculeEcam() == matriculeDemandeur;
        boolean estVendeur = tx.idVendeur() == matriculeDemandeur;
        if (!estAcheteur && !estVendeur) {
            throw new ResponseStatusException(
                HttpStatus.FORBIDDEN, "Vous n'êtes pas concerné par cette transaction");
        }
        if (!transactionRepo.annulerSiEnSequestre(idTransaction)) {
            throw new ResponseStatusException(
                HttpStatus.CONFLICT, "Cette transaction ne peut plus être annulée");
        }

        Utilisateur acheteur = utilisateurRepo.trouverParMatricule(tx.idMatriculeEcam())
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Acheteur introuvable"));
        tokenService.rembourserMarketplace(idTransaction, acheteur.idPortefeuille());
        offreRepo.marquerDisponible(tx.idOffre());
        int destinataire = estAcheteur ? tx.idVendeur() : tx.idMatriculeEcam();
        String auteur = estAcheteur ? tx.acheteurNomAffiche() : tx.vendeurNomAffiche();
        notificationService.notifier(
            destinataire,
            "MARKETPLACE",
            "Transaction annulée",
            auteur + " a annulé la transaction pour « " + tx.titreOffre() + " ».",
            "profile");
        return "Transaction annulée : l'acheteur a été remboursé et l'annonce a été remise en ligne";
    }

    /**
     * Enregistre la note (1..5) d'un acheteur pour le vendeur suite à une transaction validée.
     * Vérifie strictement : transaction existante et validée, demandeur == acheteur, pas d'auto-notation,
     * et une seule note par transaction.
     */
    @Transactional
    public void noterTransaction(int matriculeDemandeur, int idTransaction, int note, String commentaire) {
        if (note < 1 || note > 5) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "La note doit être comprise entre 1 et 5");
        }

        TransactionMarketplace tx = transactionRepo.trouverParId(idTransaction)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Transaction introuvable"));

        if (tx.idMatriculeEcam() != matriculeDemandeur) {
            throw new ResponseStatusException(
                HttpStatus.FORBIDDEN, "Seul l'acheteur de cette annonce peut noter le vendeur");
        }
        if (!"VALIDE".equals(tx.statut())) {
            throw new ResponseStatusException(
                HttpStatus.BAD_REQUEST, "Seule une vente finalisée peut être notée");
        }

        Offre offre = offreRepo.trouverParId(tx.idOffre())
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Offre associée introuvable"));

        if (offre.idMatriculeEcam() == matriculeDemandeur) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Impossible de se noter soi-même");
        }

        String commNettoye = (commentaire == null || commentaire.isBlank()) ? null : commentaire.trim();
        if (!avisRepo.creer(idTransaction, matriculeDemandeur, offre.idMatriculeEcam(), note, commNettoye)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Vous avez déjà noté cette transaction");
        }
        notificationService.notifier(
            offre.idMatriculeEcam(),
            "AVIS",
            "Nouvel avis reçu",
            tx.acheteurNomAffiche() + " vous a attribué " + note + "/5 pour « " + offre.titre() + " ».",
            "profile");
    }

    private static ChampsOffre validerChampsOffre(String titre, String description, int prix) {
        String titreNettoye = titre == null ? "" : titre.trim();
        if (titreNettoye.isEmpty() || titreNettoye.length() > 100) {
            throw new ResponseStatusException(
                HttpStatus.BAD_REQUEST, "Le titre doit contenir entre 1 et 100 caractères");
        }
        String descNettoyee = description == null ? "" : description.trim();
        if (descNettoyee.length() > 1000) {
            throw new ResponseStatusException(
                HttpStatus.BAD_REQUEST, "La description ne doit pas dépasser 1000 caractères");
        }
        if (prix <= 0) {
            throw new ResponseStatusException(
                HttpStatus.BAD_REQUEST, "Le prix doit être un entier positif");
        }
        return new ChampsOffre(titreNettoye, descNettoyee, prix);
    }

    /** Publie une nouvelle annonce avec entre 1 et 5 images. */
    @Transactional
    public int publierOffre(int matriculeVendeur, String titre, String description, int prix,
                            String categorie, String etat, List<MultipartFile> images) {
        ChampsOffre champs = validerChampsOffre(titre, description, prix);
        if (images == null || images.size() < MIN_IMAGES || images.size() > MAX_IMAGES) {
            throw new ResponseStatusException(
                HttpStatus.BAD_REQUEST,
                "Une annonce doit contenir entre " + MIN_IMAGES + " et " + MAX_IMAGES + " photos");
        }

        List<String> nomsStockes = new ArrayList<>();
        try {
            for (MultipartFile fichier : images) {
                nomsStockes.add(stockageImage.enregistrerImage(fichier));
            }
            return offreRepo.creer(
                matriculeVendeur, champs.titre(), champs.description(), champs.prix(),
                categorie, etat, nomsStockes);
        } catch (RuntimeException e) {
            nomsStockes.forEach(stockageImage::supprimerSilencieusement);
            throw e;
        }
    }

    /**
     * Modifie une annonce appartenant au vendeur tant qu'elle est disponible.
     * Supporte la conservation, la réorganisation, la suppression et l'ajout de photos (max 5).
     */
    @Transactional
    public Offre modifierOffre(int matriculeDemandeur, int idOffre, String titre, String description, int prix,
                               String categorie, String etat, List<String> ordrePhotos,
                               List<MultipartFile> nouvellesImages) {
        Offre offre = offreRepo.trouverParId(idOffre)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Offre introuvable"));

        if (offre.idMatriculeEcam() != matriculeDemandeur) {
            throw new ResponseStatusException(
                HttpStatus.FORBIDDEN, "Vous ne pouvez modifier que vos propres annonces");
        }
        if (!offre.disponible()) {
            throw new ResponseStatusException(
                HttpStatus.CONFLICT, "Impossible de modifier une annonce déjà réservée ou vendue");
        }

        ChampsOffre champs = validerChampsOffre(titre, description, prix);
        List<String> anciennesImages = offre.images() != null ? offre.images() : List.of();
        List<MultipartFile> fichiers = nouvellesImages != null ? nouvellesImages : List.of();
        int minImages = anciennesImages.isEmpty() ? 0 : MIN_IMAGES;

        List<String> nouveauxNoms = new ArrayList<>();
        List<String> imagesFinales = new ArrayList<>();

        try {
            if (ordrePhotos != null && !ordrePhotos.isEmpty()) {
                if (ordrePhotos.size() < minImages || ordrePhotos.size() > MAX_IMAGES) {
                    throw new ResponseStatusException(
                        HttpStatus.BAD_REQUEST,
                        "Une annonce doit contenir entre " + minImages + " et " + MAX_IMAGES + " photos");
                }

                Set<String> anciennesAutorisees = new HashSet<>(anciennesImages);
                Set<String> anciennesUtilisees = new HashSet<>();
                Set<Integer> indicesUtilises = new HashSet<>();

                for (String entree : ordrePhotos) {
                    if (entree == null) {
                        throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Ordre des photos invalide");
                    }
                    if (entree.startsWith("existing:")) {
                        String nom = entree.substring("existing:".length());
                        if (!anciennesAutorisees.contains(nom) || !anciennesUtilisees.add(nom)) {
                            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Image existante invalide");
                        }
                        imagesFinales.add(nom);
                    } else if (entree.startsWith("new:")) {
                        int idx;
                        try {
                            idx = Integer.parseInt(entree.substring("new:".length()));
                        } catch (NumberFormatException e) {
                            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Index de photo invalide");
                        }
                        if (idx < 0 || idx >= fichiers.size() || !indicesUtilises.add(idx)) {
                            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Nouvelle photo invalide");
                        }
                        String nomStocke = stockageImage.enregistrerImage(fichiers.get(idx));
                        nouveauxNoms.add(nomStocke);
                        imagesFinales.add(nomStocke);
                    } else {
                        throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Ordre des photos invalide");
                    }
                }
            } else {
                int total = anciennesImages.size() + fichiers.size();
                if (total < minImages || total > MAX_IMAGES) {
                    throw new ResponseStatusException(
                        HttpStatus.BAD_REQUEST,
                        "Une annonce doit contenir entre " + minImages + " et " + MAX_IMAGES + " photos");
                }
                imagesFinales.addAll(anciennesImages);
                for (MultipartFile fichier : fichiers) {
                    String nomStocke = stockageImage.enregistrerImage(fichier);
                    nouveauxNoms.add(nomStocke);
                    imagesFinales.add(nomStocke);
                }
            }

            if (!offreRepo.modifierDisponible(
                    idOffre, matriculeDemandeur, champs.titre(), champs.description(), champs.prix(),
                    categorie, etat, imagesFinales)) {
                throw new ResponseStatusException(HttpStatus.CONFLICT, "L'annonce a changé d'état");
            }
        } catch (RuntimeException e) {
            nouveauxNoms.forEach(stockageImage::supprimerSilencieusement);
            throw e;
        }

        Set<String> conservees = new HashSet<>(imagesFinales);
        for (String ancienne : anciennesImages) {
            if (!conservees.contains(ancienne)) {
                stockageImage.supprimerSilencieusement(ancienne);
            }
        }

        return offreRepo.trouverParId(idOffre)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Offre introuvable"));
    }

    /** Supprime une offre appartenant à l'utilisateur connecté tant qu'elle n'est pas encore vendue. */
    @Transactional
    public void supprimerOffre(int matriculeDemandeur, int idOffre) {
        Offre offre = offreRepo.trouverParId(idOffre)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Offre introuvable"));

        if (offre.idMatriculeEcam() != matriculeDemandeur) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Vous ne pouvez supprimer que vos propres annonces");
        }
        if (!offre.disponible()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Impossible de supprimer une annonce déjà réservée ou vendue");
        }
        if (offreRepo.aDesTransactions(idOffre)) {
            if (!offreRepo.marquerIndisponible(idOffre)) {
                throw new ResponseStatusException(HttpStatus.CONFLICT, "L'annonce a changé d'état");
            }
            return;
        }
        if (!offreRepo.supprimerDisponible(idOffre, matriculeDemandeur)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "L'annonce a changé d'état");
        }

        if (offre.images() != null) {
            offre.images().forEach(stockageImage::supprimerSilencieusement);
        }
    }

    /** Profil public d'un vendeur : nom affiché (Prénom N.), note moyenne, ventes, annonces en ligne et avis. */
    public VendeurProfilResponse profilVendeur(int matricule) {
        Utilisateur vendeur = utilisateurRepo.trouverParMatricule(matricule)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Vendeur introuvable"));

        String nomAffiche = vendeur.nomAffiche();
        List<Offre> offresDisponibles = offreRepo.listerDisponiblesParVendeur(matricule);
        List<VendeurProfilResponse.AvisPublic> avis = avisRepo.listerParVendeur(matricule);
        int nbVentes = offreRepo.compterVentesParVendeur(matricule);
        Double noteMoyenne = avis.isEmpty()
            ? null
            : avis.stream().mapToInt(VendeurProfilResponse.AvisPublic::note).average().orElse(0.0);

        return new VendeurProfilResponse(
            matricule, nomAffiche, noteMoyenne, avis.size(), nbVentes, offresDisponibles, avis);
    }
}