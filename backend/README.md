# Backend — API ALL BUSINESS

API REST en Express 4 et TypeScript. Elle tourne avec `tsx` (pas d'étape de
compilation) et parle à un PostgreSQL (Supabase en ligne).

## Démarrage

```bash
cd backend
npm ci
cp .env.production.example .env   # puis renseigner DATABASE_URL
npm run dev               # rechargement automatique, port 4000
npm start                 # démarrage simple (production)
npm run typecheck         # tsc --noEmit
```

Depuis la racine du dépôt : `npm start` démarre le backend, qui sert aussi le front
compilé (`front/frontend/dist`).

## Connexion à la base

Le backend n'a besoin que de deux variables :

```
DATABASE_URL=postgresql://postgres.<ref>:<mot-de-passe>@<hôte>:5432/postgres
DB_SSL=true
```

- `DATABASE_URL` vient de Supabase : Project Settings → Database → Connection
  string → URI. Ne la mettez jamais dans Git ni dans un message.
- `DB_SSL=true` est obligatoire pour Supabase. La vérification du certificat est
  désactivée (`rejectUnauthorized: false`), ce qui est le réglage attendu par
  Supabase.
- Sans `DATABASE_URL`, le backend retombe sur `DB_HOST` / `DB_PORT` / `DB_USER` /
  `DB_PASSWORD` / `DB_NAME` (PostgreSQL local, port 5432).

Au démarrage, `server.ts` exécute `SELECT 1`. Si la base ne répond pas, le
processus s'arrête avec `server.startup-failed`. C'est volontaire : l'erreur est
visible tout de suite dans les journaux Render.

## Contrôle de santé

```
GET /api/v1/health
```

Réponse :

```json
{ "success": true, "data": { "service": "all-business-api", "status": "ok",
  "database": "up", "databaseName": "postgres", "environment": "production" } }
```

`status` vaut `degraded` et `database` vaut `down` si la base ne répond pas.
Le code HTTP reste 200 pour que Render ne redémarre pas l'instance en boucle.

## Organisation

```
src/
├── server.ts              démarrage, contrôle de la base, arrêt propre
├── app.ts                 CORS, limitation de débit, JSON, webhooks avant JSON,
│                          fichiers statiques du front et repli SPA
├── routes/index.ts        montage des modules sous /api/v1
├── config/env.ts          lecture du .env + validation Zod + garde-fous production
├── config/database.ts     pool PostgreSQL + traduction MySQL → PostgreSQL
├── common/                middlewares et utilitaires (audit, mail, argent, etc.)
└── modules/               un dossier par domaine (routes, service, pdf, schéma)
```

Le code SQL a été écrit pour MySQL. Plutôt que de réécrire 39 fichiers,
`config/database.ts` traduit chaque requête au moment de l'envoi : `?` devient
`$1`, `LIMIT ?` reste valide, `LIKE` devient `ILIKE`, `INSERT IGNORE` devient
`ON CONFLICT DO NOTHING`, `GROUP_CONCAT` devient `STRING_AGG`, etc. Les services
continuent d'écrire du SQL MySQL et fonctionnent sur PostgreSQL.

## Variables d'environnement

| Variable | Obligatoire en production | Rôle |
|---|---|---|
| `DATABASE_URL` | oui | chaîne de connexion PostgreSQL |
| `DB_SSL` | oui (`true`) | TLS vers Supabase |
| `JWT_SECRET` | oui | 32 caractères minimum |
| `PUBLIC_APP_URL` | oui | URL publique (liens et QR des reçus) |
| `CORS_ORIGIN` | oui | origines autorisées, séparées par des virgules |
| `STORAGE_DIR` | non | stockage des justificatifs (`/var/data/storage` sur Render) |
| `MTN_WEBHOOK_SECRET`, `AIRTEL_WEBHOOK_SECRET` | recommandé | signature des webhooks |
| `SMTP_*` | non | envoi réel des e-mails (sinon codes dans les journaux) |
| `SENT_DM_*` | non | SMS / WhatsApp (sinon messages journalisés) |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | non | connexion Google |

Sur Render, `PUBLIC_APP_URL` et `CORS_ORIGIN` prennent automatiquement la valeur de
`RENDER_EXTERNAL_URL` si vous les laissez vides.

Le serveur refuse de démarrer en production si `JWT_SECRET` est faible ou si
`CORS_ORIGIN` est vide.

## Erreurs fréquentes

| Message | Cause | Solution |
|---|---|---|
| `connect ECONNREFUSED 127.0.0.1:5432` | aucune base joignable | renseigner `DATABASE_URL` |
| `password authentication failed` | mot de passe Supabase faux | Reset database password dans Supabase |
| `self signed certificate` | `DB_SSL` mal réglé | garder `DB_SSL=true` |
| `Configuration de production invalide` | secret ou origine manquante | voir le tableau ci-dessus |
