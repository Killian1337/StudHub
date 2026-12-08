package com.studhub.backend.tutorat;

import java.time.LocalDateTime;

public record SeanceRequest(String description, int prixSeance, LocalDateTime dateHeure,
                            int dureeSeance, int idMatiere) {}