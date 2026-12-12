# Front — interface ALL BUSINESS

Interface React 18 + TypeScript, construite avec Vite. Elle consomme l'API
`/api/v1` du dossier `backend/`.

Ce dossier contient aussi les migrations et les scripts de données du projet.

## Démarrage

```bash
cd front
npm ci
npm run dev            # interface sur http://localhost:5170
```

Vite redirige `/api` vers `http://127.0.0.1:4000`. Démarrez donc l'API à côté :

```bash
npm run dev:backend    # depuis front/, ou npm start dans backend/
```

Depuis la racine du dépôt, `npm run dev` lance les deux.

## Construction

```bash
npm run build          # Vite build + vérification des types (3 tsconfigs)
npm run typecheck      # types seulement
```

Le résultat va dans `frontend/dist/`. En production, Express sert ce dossier : le
front et l'API partagent la même adresse, donc aucune URL d'API à configurer.

## Organisation

```
front/
├── frontend/            interface React
│   ├── index.html
│   ├── public/          images, polices auto-hébergées
│   ├── src/
│   │   ├── api/         client HTTP et contrats typés de l'API
│   │   ├── app/         routeur, gardes, navigation par acteur
│   │   ├── auth/        session, rôles, permissions
│   │   ├── components/  mise en page et composants partagés
│   │   ├── features/    un dossier par domaine fonctionnel
│   │   └── styles/      thème clair/sombre, CSS global
│   └── vite.config.ts
├── shared/              enums, types et référentiels partagés
├── database/            migrations et données de départ
│   ├── migrations-pg/   78 migrations PostgreSQL
│   ├── seeds-pg/        rôles, permissions, secteurs, paramètres
│   ├── migrations/      migrations MySQL d'origine (conservées)
│   └── seeds/           données MySQL d'origine (conservées)
├── scripts/             migrate-pg, seed-pg, serveur de développement
└── tests/               tests d'intégration (base PostgreSQL requise)
```

## Base de données

Le projet tourne sur PostgreSQL. Les fichiers à utiliser sont ceux de
`database/migrations-pg/` et `database/seeds-pg/`.

```bash
npm run migrate:pg     # exécute les 78 migrations sur une base vide
npm run seed:pg        # charge les référentiels
```

En ligne, le plus simple est de ne pas utiliser ces commandes : collez les trois
fichiers de `supabase/` dans le SQL Editor de Supabase (voir `../SUPABASE.md`).
Le résultat est identique.

Les dossiers `migrations/` et `seeds/` (MySQL) restent dans le dépôt pour
référence. Les commandes `migrate` et `seed` ne sont plus utilisées.

## Routes principales

| Route | Accès | Page |
|---|---|---|
| `/` | public | présentation, secteurs, promotions |
| `/login`, `/register` | public | connexion, inscription |
| `/verification-recu` | public | vérifier un reçu |
| `/dashboard` | connecté | tableau de bord selon le rôle |
| `/demandes`, `/missions`, `/paiements`, `/recus` | connecté | suivi des dossiers |
| `/espace-client/*`, `/espace-entreprise/*` | clients | espaces dédiés |
| `/espace-agent/*`, `/espace-operations/*`, `/espace-finance/*` | internes | espaces dédiés |
| `/vendeur/*` | vendeur | produits, ventes, revenus |
| `/utilisateur`, `/sanctions`, `/parametres` | administrateur | gestion de la plateforme |

Chaque route privée est protégée par `app/guards.tsx`. La navigation est filtrée
par rôle et permission (`app/navigation.ts`). Le backend revérifie toujours.

## Variables

Le front n'a besoin d'aucune clé secrète. Il appelle l'API sur la même origine
(`/api/v1`). En développement, le proxy Vite s'en charge.

## Dossier technique

Le dossier complet (rôles, règles métier, historique des écrans) est dans
[`DOSSIER_TECHNIQUE.md`](DOSSIER_TECHNIQUE.md). Certaines parties datent de la
version MySQL ; la source de vérité pour la base est `../SUPABASE.md`.
