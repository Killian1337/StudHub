package com.studhub.backend.messagerie;

import java.time.LocalDateTime;

public record Conversation(int idConversation, int idOffre, int idAcheteur, LocalDateTime dateCreation) {}