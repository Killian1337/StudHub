-- Portefeuilles système (un seul de chaque, garanti par l'index uniq_portefeuille_systeme)
INSERT INTO "Portefeuille" (nbr_de_token, creation_portefeuille, type)
VALUES (0, CURRENT_DATE, 'BANQUE'), (0, CURRENT_DATE, 'SEQUESTRE')
ON CONFLICT (type) WHERE type <> 'UTILISATEUR' DO NOTHING;

-- Réserve initiale de 1 000 000 STK : le solde de la banque ET le mouvement GENESIS qui l'explique
UPDATE "Portefeuille" SET nbr_de_token = 1000000
WHERE type = 'BANQUE' AND NOT EXISTS (SELECT 1 FROM "Mouvement_token" WHERE motif = 'GENESIS');

INSERT INTO "Mouvement_token" (montant, motif, date_mouvement, statut, id_portefeuille_emetteur, id_portefeuille_destinataire)
SELECT 1000000, 'GENESIS', now(), 'VALIDE', NULL, id_portefeuille FROM "Portefeuille" WHERE type = 'BANQUE'
AND NOT EXISTS (SELECT 1 FROM "Mouvement_token" WHERE motif = 'GENESIS');

-- Matières
INSERT INTO "Matieres" (nom_matiere) VALUES
  ('Thermodynamique'),
  ('Mécanique'),
  ('Mathématiques'),
  ('Français'),
  ('Anglais'),
  ('Informatique'),
  ('Réseaux')
ON CONFLICT (nom_matiere) DO NOTHING;