package com.studhub.backend.messagerie;

public record ConversationResume(int idConversation, int idOffre, String titreOffre,
                                 int idVendeur, int idAcheteur,
                                 String dernierMessage, int nonLus,
                                 String vendeurNomAffiche, String acheteurNomAffiche,
                                 String imageOffre) {}