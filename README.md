# StudHub

StudHub est une Progressive Web App (PWA) conçue pour centraliser l'entraide pédagogique, la vie étudiante, l'insertion professionnelle et l'engagement au sein de la communauté étudiante.

---

## Fonctionnalités Principales

### Pédagogie & Entraide
- **Forum & Tutorat :** Espace de discussion dédié et réservation de sessions de tutorat entre étudiants.

### Vie Étudiante & Économie
- **Marketplace de seconde main :** Achat et vente (livres, fournitures, tech...).

### Engagement & Gamification
- **Système de réputation :** Récompense pour les auteurs de cours qui reçoivent suffisament de "j'aime"

### Gestion d'une monnaie virtuelle
- **STK (Student tokens) :** Monnaie pour acheter et vendre avec système de taxe et d'érosion au cours du temps 

---

## Tech Stack

- **Frontend :** React (via [Vite](https://vitejs.dev/)) + TypeScript + Nginx
- **Backend :** Java / Spring Boot (API REST)
- **Base de données :** PostgreSQL 18 + pgAdmin
- **Outils :** Docker Compose, Git & GitHub, VS Code

---

## Démarrage complet en une seule commande (Docker)

Depuis la racine du projet :

```bash
docker compose up --build
```

*(Ajoutez `-d` pour lancer en arrière-plan : `docker compose up -d --build`, et `docker compose down` pour tout arrêter.)*

Une fois démarré :
- **Frontend :** http://localhost:5173
- **API Backend :** http://localhost:8080
- **PostgreSQL :** `localhost:5433` (base `main`, utilisateur `user`, mot de passe `pwd`)
- **pgAdmin :** http://localhost:5050 (`26611@ecam.be` / `admin`)

> Si vous aviez déjà lancé l'ancien compose dans `db/`, arrêtez-le une fois (`cd db && docker compose down`) pour libérer les ports `5433` et `5050`.
