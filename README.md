# StudHub

[![License: PolyForm Noncommercial 1.0.0](https://img.shields.io/badge/License-PolyForm%20Noncommercial%201.0.0-blue.svg)](./LICENSE)
[![Java](https://img.shields.io/badge/Java-17%20%2F%2021-orange.svg)](#stack-technique)
[![Spring Boot](https://img.shields.io/badge/Spring%20Boot-4.1.1-brightgreen.svg)](#stack-technique)
[![React](https://img.shields.io/badge/React-19%20%2B%20TypeScript-61dafb.svg)](#stack-technique)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-18-336791.svg)](#base-de-données)
[![Tests](https://img.shields.io/badge/Tests-43%20passing-success.svg)](#tests-automatisés--ci)

**StudHub** est une plateforme web *source-available* (usage non commercial) d'entraide étudiante (conçue pour le campus **ECAM**), articulée autour d'une économie interne en **StudTokens (`STK`)**.

Chaque contribution utile à la communauté — revendre du matériel de seconde main, donner une séance de tutorat, partager une fiche de cours appréciée ou apporter une bonne réponse sur le forum — génère des **`STK`** réutilisables dans tous les autres services du campus, sans argent réel.

---

## Sommaire

1. [Économie StudToken (`STK`)](#économie-studtoken-stk)
2. [Avancement détaillé par fonctionnalité](#avancement-détaillé-par-fonctionnalité)
3. [Stack technique & architecture](#stack-technique--architecture)
4. [Démarrage rapide (Docker — 1 commande)](#démarrage-rapide-docker--1-commande)
5. [Développement local (sans Docker pour le code)](#développement-local-sans-docker-pour-le-code)
6. [Comptes de démonstration](#comptes-de-démonstration)
7. [Variables d'environnement & configuration](#variables-denvironnement--configuration)
8. [Référence de l'API REST](#référence-de-lapi-rest)
9. [Base de données](#base-de-données)
10. [Tests automatisés & CI](#tests-automatisés--ci)
11. [Sécurité & limites connues](#sécurité--limites-connues)
12. [Contribuer](#contribuer)
13. [Équipe](#équipe)
14. [Licence](#licence)

---

## Économie StudToken (`STK`)

StudHub fonctionne comme une **économie en circuit fermé à masse monétaire constante** :

- **Réserve initiale unique (`GENESIS`) :** `1 000 000 STK` initialisés une seule fois dans le portefeuille système `BANQUE` (`db/02_donnees_reference.sql`). Aucun `STK` n'est jamais créé ou détruit arbitrairement par la suite.
- **Invariant comptable garanti :**
  `BANQUE + SEQUESTRE + Σ(UTILISATEURS) = 1 000 000 STK`
- **Registre immuable :** tous les déplacements passent par une unique méthode transactionnelle (`TokenService.deplacer`) et sont journalisés dans `"Mouvement_token"`, protégée par des triggers PostgreSQL interdisant `UPDATE`, `DELETE` et `TRUNCATE`.
- **Distribution depuis la `BANQUE` :**
  - `+20 STK` à l'inscription (`DOTATION_INITIALE`)
  - `+5 STK` lorsqu'une réponse forum est acceptée (`REPONSE_ACCEPTEE`)
  - `+10 STK` lorsqu'une fiche de cours atteint 3 votes positifs (`RECOMPENSE_COURS`)
- **Régulation (recyclage vers la `BANQUE`) :**
  - **Taxe / Commission de 5 %** sur tout paiement `≥ 10 STK` (minimum `1 STK`, `0 STK` sous `10 STK`).
  - **Érosion mensuelle de 2 %** prélevée à la date anniversaire mensuelle de chaque portefeuille utilisateur (`ErosionScheduler`, vérification quotidienne à 3 h avec rattrapage automatique).
- **Séquestre (*escrow*) :** utilisé pour les échanges en présentiel (Marketplace & Tutorat) afin de bloquer les fonds jusqu'à confirmation, avec remboursement intégral (0 % de taxe) en cas d'annulation.

---

## Avancement détaillé par fonctionnalité

### Vue d'ensemble

| Module | Avancement | Statut |
|---|---|---|
| **Économie `STK` (Banque, Séquestre, Taxe, Érosion, Registre)** | 95 % | Production-ready (audit & tests de stress OK) |
| **1. Marketplace + Messagerie + Profils vendeurs** | 95 % | Très avancé (cycle complet bout-en-bout) |
| **2. Tutorat + Profils tuteurs + Notation** | 90 % | Avancé (cycle complet + gestion centralisée) |
| **3. Partage de Cours (PDF + Votes)** | 75 % | Fonctionnel (upload, achat, téléchargement protégé) |
| **4. Forum d'entraide** | 65 % | Fonctionnel (questions, réponses, récompense) |
| **Transverses (Auth JWT, Notifications, Profil, UI/UX, Docker, CI)** | 90 % | Complet pour MVP & démonstration |

---

### 1. Marketplace de seconde main *(module le plus avancé)*

#### Réalisé
- **Catalogue public & filtrage multi-critères :**
  - Consultation libre par les visiteurs (catalogue + détail produit) sans exposition de données personnelles (`Prénom N.` uniquement).
  - Recherche temps réel par mot-clé, filtre par **catégorie**, **état du produit** (`Neuf`, `Comme neuf`, `Bon état`, `État correct`), **prix maximum en STK**, et **tri** (récent, prix croissant/décroissant).
  - Badge distinctif **« Votre annonce »** sur ses propres offres et indicateur de solde insuffisant avant clic sur « Acheter ».
- **Publication, édition et suppression d'annonces :**
  - Formulaire unifié (`SellForm`) pour **créer** et **modifier** une annonce disponible (`POST` et `PUT /api/marketplace/offres`).
  - Gestion de **1 à 5 photos** (`JPG`, `PNG`, `WEBP`, ≤ 5 Mo par photo) avec validation serveur par *magic bytes*, renommage `UUID`, réordonnancement/suppression de photos lors de l'édition, et nettoyage automatique sur disque.
  - Carrousel d'images avec **lightbox plein écran** (`ImageCarousel`) et images de repli cohérentes entre Marketplace, Profil et Messagerie.
  - Suppression protégée au vendeur uniquement si l'annonce est encore disponible.
- **Paiement sécurisé par séquestre & double validation :**
  - À l'achat (`POST /api/marketplace/offres/{id}/acheter`), l'annonce passe indisponible atomiquement et le montant est bloqué en séquestre.
  - Lors de la remise en main propre, **acheteur ET vendeur** doivent chacun confirmer (`POST /api/marketplace/transactions/{id}/valider`). À la 2e confirmation, le vendeur reçoit `montant - 5 %` et la banque reçoit la taxe.
  - **Annulation** possible par l'une ou l'autre partie tant que la transaction est en cours : remboursement intégral (100 %) à l'acheteur et remise en ligne automatique de l'annonce.
  - Résistance prouvée par tests concurrents (10 acheteurs simultanés, annulation vs validation simultanées).
- **Messagerie intégrée acheteur ↔ vendeur :**
  - Création ou réouverture d'une conversation unique par couple `(annonce, acheteur)` (`UNIQUE (id_offre, id_acheteur)`).
  - Fil de messages persistant, marquage automatique comme lu, compteur global de messages non lus dans le menu utilisateur.
  - Contrôle d'accès strict anti-IDOR : seuls l'acheteur et le vendeur de l'offre peuvent lire ou écrire (`403` pour tout tiers).
- **Profil vendeur & système d'avis :**
  - Page profil vendeur (`GET /api/marketplace/vendeurs/{matricule}`, réservée aux membres connectés — `401` visiteur) : nom anonymisé `Prénom N.`, note moyenne, nombre de ventes, annonces disponibles et avis reçus.
  - Notation de **1 à 5 étoiles** + **commentaire optionnel** (≤ 500 caractères) par l'acheteur après finalisation de la transaction (1 avis unique par transaction, impossible de se noter soi-même).
- **Suivi centralisé dans « Mon profil » :**
  - Sections déroulantes dédiées (*Mes ventes marketplace*, *Mes achats marketplace*, *Mes annonces*) avec ouverture automatique des sections nécessitant une action.

#### Pistes d'évolution (v2)
- Gestion formelle des **litiges** (délai d'expiration du séquestre + arbitrage modérateur).
- Filtrage/pagination côté serveur pour des catalogues de plusieurs milliers d'annonces.
- Négociation d'offre de prix intégrée dans la messagerie.

---

### 2. Tutorat entre pairs

#### Réalisé
- **Publication & édition de séances :**
  - Proposition d'une séance liée à une matière (`Matieres`), avec description, date/heure, durée (minutes) et tarif en `STK`.
  - **Modification** d'une séance encore disponible (`PUT /api/tutorat/seances/{id}`) par le tuteur.
  - En-tête compact, grille 2 colonnes, affichage humain des dates et badge **« Bientôt »** pour les séances imminentes.
- **Recherche & filtres :**
  - Recherche par description, matière, nom du tuteur ou de l'étudiant ; filtres par matière, rôle (tuteur/étudiant), statut et tri.
  - Indicateur de solde insuffisant avant réservation (respectant le mode solde masqué).
- **Cycle complet avec séquestre :**
  - `DISPONIBLE` → `RESERVEE` (réservation par un étudiant : `STK` bloqués en séquestre) → `TERMINEE` (marquée par le tuteur après le cours) → `VALIDEE` (confirmée par l'étudiant : versement `montant - 5 %` au tuteur + `5 %` banque).
  - Annulation possible par le tuteur ou l'étudiant avant validation finale → remboursement intégral (100 %) à l'étudiant.
- **Profil tuteur & avis dédiés :**
  - Page profil tuteur (`GET /api/tutorat/tuteurs/{matricule}`, réservée aux membres connectés) affichant `Prénom N.`, note moyenne, nombre de séances validées, séances disponibles et avis étudiants.
  - Notation **1 à 5 étoiles + commentaire** après une séance validée (`POST /api/tutorat/seances/{id}/noter`, table `"Avis_tutorat"`).
- **Centralisation dans « Mon profil » :**
  - Toutes les séances en attente d'action (terminer, valider, noter, annuler) sont regroupées dans la section déroulante *Mes séances de tutorat* du profil.

#### Pistes d'évolution (v2)
- Messagerie directe dédiée à une séance de tutorat (sur le modèle de la messagerie marketplace).
- Demandes de tutorat inversées (un étudiant poste un besoin, un tuteur répond) et export calendrier `.ics`.

---

### 3. Partage de fiches de cours (PDF)

#### Réalisé
- **Dépôt sécurisé de PDF :**
  - Upload `multipart/form-data` (≤ 10 Mo) rattaché à une matière, avec titre, description et prix en `STK` (gratuit `0 STK` ou payant).
  - Vérification des **magic bytes `%PDF-`** côté serveur (`StockagePdfService`) et stockage sous nom `UUID` hors de tout nom utilisateur.
- **Achat & téléchargement contrôlé :**
  - Déblocage instantané (`POST /api/cours/{id}/acheter`) par transfert direct (`Acheteur → Auteur`, commission `5 %` → `BANQUE`), enregistré dans `"Acheter_acces"`.
  - Téléchargement protégé (`GET /api/cours/{id}/fichier` avec header `Authorization: Bearer`) : vérifie côté backend que l'utilisateur est soit l'auteur, soit un acheteur ayant acquis l'accès (`403` sinon).
- **Votes communautaires & récompense :**
  - Vote positif (`+1`) ou négatif (`-1`) unique par étudiant (`POST /api/cours/{id}/voter`).
  - Au seuil de **3 votes positifs**, l'auteur reçoit automatiquement **`+10 STK`** depuis la banque (garanti une seule fois via `UPDATE ... WHERE recompense_versee = false`).
  - Au seuil de **3 votes négatifs**, le cours est automatiquement masqué (`VALIDE → MASQUE`).
- **Catalogue & filtres :** recherche par titre/description/matière, filtres par matière et statut.

#### Pistes d'évolution (v2)
- Persistance complète côté backend de la liste « mes cours achetés / mes votes » (aujourd'hui complétée par un cache `localStorage` côté UI) + aperçu de la 1re page PDF.
- Édition/suppression d'un cours par son auteur, stockage objet séparé (S3/MinIO) et tatouage (*watermarking*) dynamique des PDF téléchargés.

---

### 4. Forum d'entraide

#### Réalisé
- **Questions & réponses :**
  - Création de discussions (`POST /api/forum/posts`), consultation de la liste et du fil de réponses (`GET /api/forum/posts/{id}/reponses`), ajout de réponses (`POST /api/forum/posts/{id}/reponses`).
  - Recherche par titre/description et filtres/tri côté frontend.
- **Acceptation de réponse & récompense `STK` :**
  - L'auteur de la question peut accepter **une** réponse d'un autre étudiant (`POST /api/forum/reponses/{id}/accepter`) → crédite automatiquement **`+5 STK`** à l'auteur de la réponse depuis la banque et envoie une notification.
  - Garde-fous métier : impossible d'accepter sa propre réponse (`400`), impossible d'accepter sur le post d'autrui (`403`), une seule réponse acceptée par discussion (`409`).

#### Pistes d'évolution (v2)
- Catégories / tags par matière, édition & suppression de posts/réponses, support Markdown/blocs de code et votes sur les réponses.

---

### Fonctionnalités transverses réalisées
- **Authentification & confidentialité :** inscription/connexion ECAM, mots de passe hachés `BCrypt`, JWT `HS256` stateless (120 min), anonymisation `Prénom N.` sur toutes les vues publiques, protection `401` visiteur sur les profils et sections membres.
- **Portefeuille (`Wallet`) :** affichage du solde `STK`, bouton discret pour **masquer/afficher le solde**, historique enrichi et lisible de tous les mouvements (avec taxe 5 % et érosion 2 % clairement présentées, sans jargon technique interne).
- **Notifications persistantes :** table `"Notification"`, déclenchées sur les événements Marketplace, Tutorat, Forum et Cours ; regroupées avec les messages non lus dans le menu utilisateur de la barre de navigation (nom mis en évidence en rouge dès qu'une alerte est non lue).
- **Expérience UI/UX :** menu tiroir hamburger, modales de confirmation et toasts personnalisés (`UiFeedbackContext`, zéro `window.confirm`), favicon SVG StudHub.

---

## Stack technique & architecture

| Couche | Technologies |
|---|---|
| **Frontend** | React 19, TypeScript 7, Vite 8, Lucide React, Nginx 1.27 (Docker) |
| **Backend** | Java 17/21, Spring Boot 4.1.1, Spring Security 7 + OAuth2 Resource Server (JWT HS256), `JdbcTemplate`, Maven |
| **Base de données** | PostgreSQL 18 (17 tables, triggers PL/pgSQL d'immutabilité, contraintes `CHECK` / `UNIQUE` / `FK`), pgAdmin 4 |
| **Qualité & DevOps** | JUnit 5, Mockito, MockMvc, GitHub Actions CI, Docker & Docker Compose multi-stage |

### Structure du dépôt

```text
StudHub/
├── docker-compose.yml              # Stack complète en 1 commande (postgres, pgadmin, backend, frontend)
├── LICENSE                         # Licence PolyForm Noncommercial 1.0.0
├── README.md
├── .github/workflows/ci.yml        # CI : tests backend PostgreSQL 18 + lint & build frontend
├── db/
│   ├── 01_schema.sql               # Schéma complet (17 tables, index, FK, triggers immuables)
│   ├── 02_donnees_reference.sql    # BANQUE (1 000 000 STK / GENESIS), SEQUESTRE, 7 matières
│   └── docker-compose.yml          # Compose léger DB seule (optionnel)
├── backend/
│   ├── Dockerfile                  # Build multi-stage Maven 3.9 + JRE 21 Alpine (non-root)
│   ├── pom.xml
│   └── src/
│       ├── main/java/com/studhub/backend/
│       │   ├── auth/               # AuthController, AuthService, JwtService, DTOs
│       │   ├── common/             # GlobalExceptionHandler, AvisRequest
│       │   ├── config/             # SecurityConfig, WebConfig, SchemaMigration, DataSeeder*
│       │   ├── cours/              # CoursController/Service/Repository, Matiere*, StockagePdfService
│       │   ├── economy/            # TokenController/Service, Portefeuille*, MouvementToken*, ErosionScheduler
│       │   ├── forum/              # ForumController/Service, PostForum*, ReponseForum*
│       │   ├── marketplace/        # MarketplaceController/Service, Offre*, Transaction*, Avis*, StockageImageService
│       │   ├── messagerie/         # MessagerieController/Service/Repository, Conversation*, Message*
│       │   ├── notification/       # NotificationController/Service/Repository
│       │   ├── tutorat/            # TutoratController/Service, SeanceTutorat*, AvisTutorat*
│       │   └── utilisateur/        # UtilisateurController/Service/Repository
│       └── test/java/com/studhub/backend/
│           ├── auth/, economy/, forum/, marketplace/, tutorat/   # 31 tests unitaires
│           └── integration/        # 12 tests intégration, concurrence & sécurité (PostgreSQL 18)
└── frontend/
    ├── Dockerfile                  # Build multi-stage Node 22 + Nginx Alpine
    ├── nginx.conf                  # Configuration SPA + gzip + cache assets
    └── src/
        ├── api/client.ts           # Client HTTP Bearer, types TS, helpers images/dates
        ├── components/             # Auth, Profile, Wallet, SellForm, Product*, SellerProfile, Tutor*, Messages, Cours, Forum...
        ├── context/                # UiFeedbackContext (modales + toasts)
        └── utils/tutorat.ts        # Helpers partagés tutorat
```

---

## Démarrage rapide (Docker — 1 commande)

**Prérequis :** [Docker Desktop](https://www.docker.com/products/docker-desktop/) installé et démarré.

Depuis la racine du dépôt :

```bash
git clone https://github.com/Killian1337/StudHub.git
cd StudHub
docker compose up --build
```

- Lancer en arrière-plan : `docker compose up -d --build`
- Voir les logs : `docker compose logs -f`
- Tout arrêter : `docker compose down`
- Tout réinitialiser (supprime aussi les volumes DB et uploads) : `docker compose down -v`

> Si vous aviez déjà lancé le compose situé dans `db/`, arrêtez-le une fois (`cd db && docker compose down`) afin de libérer les ports `5433` et `5050`.

### Services disponibles

| Service | URL / Adresse | Identifiants par défaut |
|---|---|---|
| **Application Frontend** | http://localhost:5173 | Voir [Comptes de démonstration](#comptes-de-démonstration) |
| **API Backend** | http://localhost:8080/api | Header `Authorization: Bearer <JWT>` |
| **PostgreSQL 18** | `localhost:5433` (base `main`) | `user` / `pwd` |
| **pgAdmin 4** | http://localhost:5050 | `26611@ecam.be` / `admin` |

---

## Développement local (sans Docker pour le code)

**Prérequis :** Docker (pour PostgreSQL), **Java 17+** (JDK 21 recommandé), **Node.js 20+**.

### 1. Base de données PostgreSQL
```bash
cd db
docker compose up -d
```

### 2. Backend Spring Boot (port `8080`)
```bash
cd backend
# Linux / macOS
./mvnw clean spring-boot:run

# Windows PowerShell
.\mvnw.cmd clean spring-boot:run
```

### 3. Frontend React / Vite (port `5173`)
```bash
cd frontend
npm install
npm run dev
```

Ouvrez ensuite http://localhost:5173.

---

## Comptes de démonstration

Au premier démarrage (hors profil `test`), `DataSeeder` et `DataSeederContenu` peuplent automatiquement des comptes, annonces, cours PDF, séances de tutorat et discussions forum.

**Mot de passe commun :** `StudHub2026!`

| Étudiant | E-mail ECAM | Matricule | Solde initial |
|---|---|---|---|
| Alice Dupont | `21001@ecam.be` | `21001` | `120 STK` |
| Lucas Martin | `21002@ecam.be` | `21002` | `45 STK` |
| Chloé Bernard | `21003@ecam.be` | `21003` | `650 STK` |
| Noah Lambert | `21004@ecam.be` | `21004` | `20 STK` |
| Emma Moreau | `21005@ecam.be` | `21005` | `210 STK` |

---

## Variables d'environnement & configuration

Toutes les propriétés sensibles sont surchargeables via variables d'environnement (avec valeurs par défaut pour le développement local dans `backend/src/main/resources/application.properties` et `docker-compose.yml`) :

| Variable | Défaut (dev) | Rôle |
|---|---|---|
| `DB_URL` | `jdbc:postgresql://localhost:5433/main` | URL JDBC PostgreSQL (`postgres:5432` dans Docker) |
| `DB_USER` | `user` | Utilisateur PostgreSQL |
| `DB_PASSWORD` | `pwd` | Mot de passe PostgreSQL |
| `JWT_SECRET` | `dev-secret-studhub-...` | Clé secrète HMAC-SHA256 (**≥ 32 caractères**, à changer obligatoirement en prod) |
| `STORAGE_DIR` | `uploads` | Dossier racine de stockage des PDF et photos d'annonces |
| `CORS_ORIGINS` | `http://localhost:5173,http://127.0.0.1:5173` | Origines autorisées (séparées par virgules) |
| `VITE_API_URL` | `http://localhost:8080/api` | URL de l'API injectée au build du frontend |
| `studhub.jwt.expiration-minutes` | `120` | Durée de validité des JWT (en minutes) |
| `studhub.erosion.cron` | `0 0 3 * * *` | Planification de la vérification quotidienne d'érosion mensuelle |

---

## Référence de l'API REST

Toutes les routes marquées **🔒 JWT** exigent le header `Authorization: Bearer <token>`.

### Authentification & Utilisateurs
| Méthode | Route | Accès | Description |
|---|---|---|---|
| `POST` | `/api/utilisateurs/inscription` | Public | Créer un compte + portefeuille (`+20 STK`) |
| `POST` | `/api/utilisateurs/connexion` | Public | Connexion → renvoie `{ token, matricule, nom, prenom }` |
| `GET` | `/api/utilisateurs/moi` | 🔒 JWT | Profil de l'utilisateur connecté |

### Économie `STK`
| Méthode | Route | Accès | Description |
|---|---|---|---|
| `GET` | `/api/tokens/solde` | 🔒 JWT | Solde courant en `STK` |
| `GET` | `/api/tokens/historique` | 🔒 JWT | Historique enrichi des mouvements |
| `GET` | `/api/tokens/bilan` | 🔒 JWT | Audit global (masse `1 000 000 STK` + cohérence portefeuilles) |

### Marketplace & Messagerie
| Méthode | Route | Accès | Description |
|---|---|---|---|
| `GET` | `/api/marketplace/offres` | Public | Lister les annonces disponibles |
| `GET` | `/api/marketplace/offres/{id}` | Public | Détail d'une annonce |
| `GET` | `/api/marketplace/images/{nom}` | Public | Servir une image d'annonce |
| `GET` | `/api/marketplace/vendeurs/{matricule}` | 🔒 JWT | Profil public d'un vendeur (`Prénom N.`, note, avis, offres) |
| `POST` | `/api/marketplace/offres` | 🔒 JWT | Publier une annonce (JSON ou Multipart 1–5 photos) |
| `PUT` | `/api/marketplace/offres/{id}` | 🔒 JWT | Modifier une annonce disponible (vendeur uniquement) |
| `DELETE` | `/api/marketplace/offres/{id}` | 🔒 JWT | Supprimer une annonce disponible (vendeur uniquement) |
| `POST` | `/api/marketplace/offres/{id}/acheter` | 🔒 JWT | Acheter une annonce (blocage en séquestre) |
| `GET` | `/api/marketplace/mes-offres`, `/achats`, `/ventes` | 🔒 JWT | Suivi personnel marketplace |
| `POST` | `/api/marketplace/transactions/{id}/valider` | 🔒 JWT | Confirmer la remise (acheteur + vendeur → libération) |
| `POST` | `/api/marketplace/transactions/{id}/annuler` | 🔒 JWT | Annuler en séquestre (remboursement 100 %) |
| `POST` | `/api/marketplace/transactions/{id}/noter` | 🔒 JWT | Noter le vendeur (1–5 étoiles + commentaire) |
| `POST` | `/api/offres/{idOffre}/conversation` | 🔒 JWT | Ouvrir ou récupérer la conversation d'une annonce |
| `GET` | `/api/conversations` | 🔒 JWT | Lister mes conversations + non lus |
| `GET` / `POST` | `/api/conversations/{id}/messages` | 🔒 JWT | Lire (marque lu) / envoyer un message |

### Tutorat
| Méthode | Route | Accès | Description |
|---|---|---|---|
| `GET` | `/api/tutorat/seances` (`?matiere=`) | 🔒 JWT | Séances disponibles (filtre matière optionnel) |
| `GET` | `/api/tutorat/seances/{id}`, `/mes-seances` | 🔒 JWT | Détail d'une séance / mes séances |
| `GET` | `/api/tutorat/tuteurs/{matricule}` | 🔒 JWT | Profil tuteur (`Prénom N.`, note, avis, séances) |
| `POST` / `PUT` | `/api/tutorat/seances` / `/{id}` | 🔒 JWT | Proposer / modifier une séance disponible |
| `POST` | `/api/tutorat/seances/{id}/reserver` | 🔒 JWT | Réserver une séance (blocage en séquestre) |
| `POST` | `/api/tutorat/seances/{id}/terminer` | 🔒 JWT | Marquer la séance effectuée (tuteur) |
| `POST` | `/api/tutorat/seances/{id}/valider` | 🔒 JWT | Valider et payer le tuteur (étudiant) |
| `POST` | `/api/tutorat/seances/{id}/annuler` | 🔒 JWT | Annuler et rembourser (100 %) |
| `POST` | `/api/tutorat/seances/{id}/noter` | 🔒 JWT | Noter le tuteur (1–5 étoiles + commentaire) |

### Cours, Forum & Notifications
| Méthode | Route | Accès | Description |
|---|---|---|---|
| `GET` | `/api/matieres` | 🔒 JWT | Lister les matières |
| `GET` / `POST` | `/api/cours` | 🔒 JWT | Lister les cours valides / déposer un PDF |
| `GET` | `/api/cours/{id}`, `/{id}/fichier` | 🔒 JWT | Détail / télécharger le PDF (auteur ou acheteur) |
| `POST` | `/api/cours/{id}/acheter`, `/{id}/voter?pour=` | 🔒 JWT | Débloquer un cours / voter (`+1` ou `-1`) |
| `GET` / `POST` | `/api/forum/posts` | 🔒 JWT | Lister / créer une discussion |
| `GET` / `POST` | `/api/forum/posts/{id}/reponses` | 🔒 JWT | Lire / poster une réponse |
| `POST` | `/api/forum/reponses/{id}/accepter` | 🔒 JWT | Accepter une réponse (`+5 STK` à son auteur) |
| `GET` | `/api/notifications`, `/non-lues/count` | 🔒 JWT | Lister les notifications / compter les non lues |
| `POST` | `/api/notifications/{id}/lire`, `/lire-tout` | 🔒 JWT | Marquer lue(s) |

---

## Base de données

Le schéma PostgreSQL 18 comprend **17 tables** définies dans [`db/01_schema.sql`](./db/01_schema.sql) et initialisées par [`db/02_donnees_reference.sql`](./db/02_donnees_reference.sql) :

- **Utilisateurs & Économie :** `"Utilisateur"`, `"Portefeuille"`, `"Mouvement_token"` (+ triggers `trg_mouvement_immuable` et `trg_mouvement_no_truncate`).
- **Marketplace & Messagerie :** `"Offres_marketplace"`, `"Enregistrement_marketplace"`, `"Avis_marketplace"`, `"Conversation"`, `"Message_conversation"`.
- **Tutorat :** `"Seance_tutorat"`, `"Avis_tutorat"`.
- **Cours & Forum :** `"Matieres"`, `"Cours"`, `"Acheter_acces"`, `"Vote_cours"`, `"Poste_forum"`, `"Reponse_forum"`.
- **Transverse :** `"Notification"`.

Au démarrage du backend, `SchemaMigration` applique également de manière idempotente les évolutions de schéma sur une base existante.

---

## Tests automatisés & CI

Le projet inclut **43 tests automatisés** exécutés sur chaque push/PR via [`.github/workflows/ci.yml`](./.github/workflows/ci.yml) :

- **31 tests unitaires (JUnit 5 + Mockito)** — exécutables sans base de données :
  - `TokenServiceTest` (11), `MarketplaceServiceTest` (8), `TutoratServiceTest` (4), `JwtServiceTest` (4), `AuthServiceTest` (2), `ForumServiceTest` (2).
- **12 tests d'intégration, de concurrence & de sécurité sur PostgreSQL 18 isolé (`studhub_test`)** :
  - `EconomieIntegriteIntegrationTest` (7) : immutabilité des triggers, rollback sur solde insuffisant, double validation + taxe 5 %, annulation + anti-réutilisation, 10 acheteurs concurrents, annulation vs validation concurrentes, scénario enchaîné vérifiant `1 000 000 STK` constants et `0` portefeuille incohérent.
  - `SecuriteAuthIntegrationTest` (5, `MockMvc` + vraie `SecurityConfig`) : BCrypt + non-exposition du mot de passe + `409` doublon, `401` visiteur sur toutes les routes privées, rejet des JWT malformés/expirés/forgés/trafiqués, anti-IDOR `403` inter-utilisateurs, confidentialité `Prénom N.`.

### Lancer les tests localement

```bash
# Backend : tests unitaires (+ intégration automatiquement si la base studhub_test existe)
cd backend
./mvnw test

# Frontend : lint + build TypeScript/Vite
cd frontend
npm ci && npm run lint && npm run build
```

Pour activer aussi les 12 tests d'intégration en local, initialisez une fois la base isolée `studhub_test` :

```bash
docker exec studhub-postgres psql -U user -d postgres -c "CREATE DATABASE studhub_test;"
docker exec -i studhub-postgres psql -U user -d studhub_test -f /docker-entrypoint-initdb.d/01_schema.sql
docker exec -i studhub-postgres psql -U user -d studhub_test -f /docker-entrypoint-initdb.d/02_donnees_reference.sql
```

---

## Sécurité & limites connues

### Protections déjà en place
- Mots de passe hachés **BCrypt** (jamais renvoyés dans les réponses JSON).
- Authentification **JWT `HS256` stateless** + identité systématiquement extraite de `jwt.getSubject()`.
- **100 % de requêtes SQL préparées** (`JdbcTemplate` avec `?`) → protection contre les injections SQL.
- **Échappement natif React** (zéro `dangerouslySetInnerHTML`) → protection contre le XSS de base.
- **Anti-IDOR (`403`)** sur les offres, transactions, séances, conversations et téléchargements PDF.
- **Validation des fichiers par *magic bytes*** (`%PDF-`, JPEG, PNG, WEBP) + renommage `UUID` + contrôle anti-*Path Traversal*.
- **Transactions ACID (`@Transactional`)** + `UPDATE` atomiques + triggers SQL d'immutabilité.

### Durcissements recommandés avant mise en production publique
- Déployer derrière un reverse proxy **HTTPS/TLS** avec en-têtes de sécurité (`Content-Security-Policy`, `X-Frame-Options`, `X-Content-Type-Options: nosniff`, `HSTS`).
- Remplacer le secret `JWT_SECRET` de développement et les mots de passe DB par des secrets de production ; passer en production sur un **Access Token court + Refresh Token en cookie `HttpOnly; Secure; SameSite=Strict`**.
- Ajouter une **validation backend stricte** sur l'inscription (`@ecam.be`, politique de mot de passe), du **rate limiting** (anti-brute-force / anti-Sybil) et une vérification d'identité réelle (confirmation e-mail ou **SSO ECAM OIDC**).
- Déporter les fichiers uploadés sur un **stockage objet séparé** (S3 / MinIO) avec scan antivirus (ClamAV) et suppression des métadonnées EXIF.
- Introduire une gestion des rôles (**RBAC**) pour réserver `/api/tokens/bilan` et l'arbitrage des litiges aux administrateurs.

---

## Contribuer

Les contributions sont les bienvenues !

1. Forkez le dépôt et créez une branche dédiée (`git checkout -b feat/ma-fonctionnalite`).
2. Respectez l'organisation par module (`backend/.../<module>`) et les conventions existantes.
3. Vérifiez que la suite complète passe avant d'ouvrir une Pull Request :
   - Backend : `./mvnw test`
   - Frontend : `npm run lint && npm run build`
4. Ouvrez une Pull Request claire décrivant vos changements.

---

## Équipe

Projet réalisé par :

- **Tayeb Hussain**
- **Rayane Debusschere**
- **Augustin Dermonde**
- **Nolan Messager**
- **Killian Berthier**

---

## Licence

Ce projet est distribué sous licence **[PolyForm Noncommercial License 1.0.0](./LICENSE)** (`PolyForm-Noncommercial-1.0.0`).

- **Autorisé :** consulter, cloner, utiliser, modifier, héberger et redistribuer le code librement pour tout usage **non commercial** (personnel, étudiant, éducatif, associatif, recherche publique).
- **Interdit :** toute **vente du logiciel** ou exploitation à but commercial sans autorisation écrite préalable des auteurs.
- **Mention obligatoire :** toute redistribution doit conserver le texte/lien de la licence ainsi que la notice `Required Notice: Copyright (c) 2026 Tayeb Hussain, Rayane Debusschere, Augustin Dermonde, Nolan Messager, Killian Berthier (https://github.com/Killian1337/StudHub)`.

*(Note : en raison de la restriction sur l'usage commercial, il s'agit d'une licence **source-available non commerciale** et non d'une licence certifiée OSI au sens strict.)*
