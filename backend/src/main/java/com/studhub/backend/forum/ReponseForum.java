package com.studhub.backend.forum;

import java.time.LocalDateTime;

public record ReponseForum(
    int idReponse,
    String contenu,
    LocalDateTime dateReponse,
    boolean estAcceptee,
    int idPoste,
    int idMatriculeEcam
) {}