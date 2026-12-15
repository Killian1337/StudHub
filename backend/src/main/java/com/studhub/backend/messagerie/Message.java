package com.studhub.backend.messagerie;

import java.time.LocalDateTime;

public record Message(int idMessage, int idConversation, int idExpediteur,
                      String contenu, LocalDateTime dateEnvoi, boolean lu) {}