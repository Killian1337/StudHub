package com.studhub.backend.cours;

import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.UUID;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.FileSystemResource;
import org.springframework.core.io.Resource;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

@Service
public class StockagePdfService {

    private final Path dossier;

    public StockagePdfService(@Value("${studhub.storage.dir:uploads}") String dir) throws IOException {
        this.dossier = Path.of(dir).toAbsolutePath().normalize();
        Files.createDirectories(dossier);
    }

    public String enregistrerOctets(byte[] contenu) {
        String nom = UUID.randomUUID() + ".pdf";
        try {
            Files.write(dossier.resolve(nom), contenu);
        } catch (IOException e) {
            throw new IllegalStateException("Impossible d'écrire le PDF de démonstration", e);
        }
        return nom;
    }

    /** Vérifie que c'est un PDF, l'enregistre sous un nom UUID et renvoie ce nom. */
    public String enregistrerPdf(MultipartFile fichier) {
        if (fichier == null || fichier.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Fichier manquant");
        }
        try {
            try (InputStream in = fichier.getInputStream()) {
                String debut = new String(in.readNBytes(5), StandardCharsets.US_ASCII);
                if (!debut.equals("%PDF-")) {
                    throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Le fichier doit être un PDF");
                }
            }
            String nom = UUID.randomUUID() + ".pdf";
            fichier.transferTo(dossier.resolve(nom));
            return nom;
        } catch (IOException e) {
            throw new ResponseStatusException(HttpStatus.INTERNAL_SERVER_ERROR, "Erreur d'enregistrement");
        }
    }

    public Resource charger(String nom) {
        Path chemin = dossier.resolve(nom).normalize();
        if (!chemin.startsWith(dossier) || !Files.exists(chemin)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Fichier introuvable");
        }
        return new FileSystemResource(chemin);
    }
}
