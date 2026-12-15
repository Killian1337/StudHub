package com.studhub.backend.marketplace;

import java.io.IOException;
import java.io.InputStream;
import java.nio.file.Files;
import java.nio.file.InvalidPathException;
import java.nio.file.Path;
import java.util.UUID;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.FileSystemResource;
import org.springframework.core.io.Resource;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

@Service
public class StockageImageService {

    private static final long MAX_TAILLE_IMAGE = 5L * 1024 * 1024;

    private final Path dossier;

    public StockageImageService(@Value("${studhub.storage.dir:uploads}") String dir) throws IOException {
        this.dossier = Path.of(dir, "offres").toAbsolutePath().normalize();
        Files.createDirectories(dossier);
    }

    /** Valide que le fichier est une image JPG, PNG ou WEBP (<= 5 Mo) et la stocke sous un nom UUID. */
    public String enregistrerImage(MultipartFile fichier) {
        if (fichier == null || fichier.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Image manquante");
        }
        if (fichier.getSize() > MAX_TAILLE_IMAGE) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Chaque image ne doit pas dépasser 5 Mo");
        }

        try {
            byte[] entete;
            try (InputStream in = fichier.getInputStream()) {
                entete = in.readNBytes(12);
            }
            String extension = detecterExtension(entete);
            if (extension == null) {
                throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST, "Format d'image invalide (JPG, PNG ou WEBP uniquement)");
            }

            String nom = UUID.randomUUID() + extension;
            fichier.transferTo(dossier.resolve(nom));
            return nom;
        } catch (ResponseStatusException e) {
            throw e;
        } catch (IOException e) {
            throw new ResponseStatusException(HttpStatus.INTERNAL_SERVER_ERROR, "Erreur d'enregistrement de l'image");
        }
    }

    public void supprimerSilencieusement(String nom) {
        try {
            Path chemin = dossier.resolve(nom).normalize();
            if (chemin.startsWith(dossier)) {
                Files.deleteIfExists(chemin);
            }
        } catch (IOException | InvalidPathException ignored) {
            // Nettoyage best-effort
        }
    }

    public Resource charger(String nom) {
        Path chemin = dossier.resolve(nom).normalize();
        if (!chemin.startsWith(dossier) || !Files.exists(chemin)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Image introuvable");
        }
        return new FileSystemResource(chemin);
    }

    public MediaType mediaType(String nom) {
        String lower = nom.toLowerCase();
        if (lower.endsWith(".png")) return MediaType.IMAGE_PNG;
        if (lower.endsWith(".webp")) return MediaType.parseMediaType("image/webp");
        return MediaType.IMAGE_JPEG;
    }

    private static String detecterExtension(byte[] b) {
        // JPEG : FF D8 FF
        if (b.length >= 3
                && (b[0] & 0xFF) == 0xFF
                && (b[1] & 0xFF) == 0xD8
                && (b[2] & 0xFF) == 0xFF) {
            return ".jpg";
        }
        // PNG : 89 50 4E 47 0D 0A 1A 0A
        if (b.length >= 8
                && (b[0] & 0xFF) == 0x89
                && b[1] == 0x50 && b[2] == 0x4E && b[3] == 0x47
                && b[4] == 0x0D && b[5] == 0x0A && b[6] == 0x1A && b[7] == 0x0A) {
            return ".png";
        }
        // WEBP : RIFF....WEBP
        if (b.length >= 12
                && b[0] == 'R' && b[1] == 'I' && b[2] == 'F' && b[3] == 'F'
                && b[8] == 'W' && b[9] == 'E' && b[10] == 'B' && b[11] == 'P') {
            return ".webp";
        }
        return null;
    }
}
