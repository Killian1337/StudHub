package com.studhub.backend.forum;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record ReponseRequest(@NotBlank @Size(max = 5000) String contenu) {}