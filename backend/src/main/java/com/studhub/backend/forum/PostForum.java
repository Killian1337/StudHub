package com.studhub.backend.forum;

import java.time.LocalDateTime;

public record PostForum(
    int idPoste,
    String titre,
    String descriptionPoste,
    LocalDateTime dateCreation,
    int idMatriculeEcam
) {}