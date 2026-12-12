# ALL BUSINESS

Plateforme de mise en relation économique — Congo-Brazzaville, montants en FCFA.

Le dépôt contient l'API et l'interface dans un seul projet. Un seul service Render
suffit : Express sert l'API `/api/v1` et le front React compilé. La base est un
PostgreSQL hébergé sur Supabase.

## Ce qui est dans le dépôt

| Dossier | Contenu |
|---|---|
| `backend/` | API REST Express + TypeScript (20 modules métier) |
| `front/` | Interface React + Vite, migrations et scripts de données |
| `supabase/` | Trois fichiers SQL prêts à coller dans Supabase |
| `scripts/` | Outils de construction du SQL PostgreSQL |
| `render.yaml` | Configuration du service Render (Blueprint) |

## Démarrage rapide

```bash
npm install            # installe front/ et backend/
npm run setup          # ou : installation reproductible (npm ci)
npm run build          # compile le front et vérifie les types
npm start              # démarre l'API + l'interface sur http://127.0.0.1:4000
```

En développement, deux serveurs avec rechargement automatique :

```bash
npm run dev            # API :4000 et interface :5170 (proxy /api)
```

## Base de données

La base est en PostgreSQL. Trois fichiers, dans cet ordre, dans le SQL Editor de
Supabase :

| Ordre | Fichier | Contenu |
|---|---|---|
| 1 | `supabase/01_schema.sql` | 79 tables, 237 index, 168 clés étrangères, 34 triggers |
| 2 | `supabase/02_seed.sql` | 12 rôles, 71 permissions, secteurs, paramètres, plan comptable |
| 3 | `supabase/03_premier_admin.sql` | Donne le rôle administrateur à votre compte |

Les fichiers 1 et 2 ont été exécutés sur un PostgreSQL 16 réel : 436 instructions,
0 erreur. Procédure détaillée : [`SUPABASE.md`](SUPABASE.md).

Après l'étape 3, le backend se connecte avec la chaîne de connexion Supabase
(Project Settings → Database → Connection string → URI) :

```
DATABASE_URL=postgresql://...
DB_SSL=true
```

Le serveur refuse de démarrer si la base est injoignable. C'est voulu : l'erreur
apparaît dans les journaux au lieu de casser les requêtes plus tard.

## Déploiement

Un seul service, une seule commande de build.

1. Base : les trois fichiers SQL ci-dessus.
2. Render → **New → Blueprint** → dépôt `all_business` → branche `main`,
   **Root Directory vide**.
3. Renseigner `DATABASE_URL` quand Render le demande. `DB_SSL=true` est déjà dans
   `render.yaml`, ainsi que les secrets générés (`JWT_SECRET`, webhooks).
4. Contrôle : `https://<service>.onrender.com/api/v1/health` doit répondre
   `200` avec `"database": "up"`.

Le Blueprint est gratuit, comme le service : `render.yaml` utilise `plan: free`.
Deux limites du plan gratuit : le site s'endort après 15 minutes sans visite, et
il n'y a pas de disque, donc les justificatifs envoyés sont perdus au
redéploiement. Pour les garder, passer au plan Starter (environ 7 $/mois) et
décommenter le bloc `disk` de `render.yaml`.

Détails et dépannage : [`DEPLOIEMENT_RENDER.md`](DEPLOIEMENT_RENDER.md).

## Commandes utiles

| Objectif | Commande |
|---|---|
| Compiler le front + vérifier les types | `npm run build` |
| Vérifier seulement les types | `npm run typecheck` |
| Créer les tables sur une base PostgreSQL vide | `npm run migrate:pg` |
| Charger les référentiels PostgreSQL | `npm run seed:pg` |
| Démarrer en production | `npm start` |

Les fichiers SQL de `supabase/` sont la voie recommandée : aucune clé n'est
nécessaire, et le résultat est identique.

## Documentation

- [`SUPABASE.md`](SUPABASE.md) — créer la base, nommer l'administrateur
- [`DEPLOIEMENT_RENDER.md`](DEPLOIEMENT_RENDER.md) — mise en ligne du service
- [`front/README.md`](front/README.md) — interface, routes, migrations
- [`backend/README.md`](backend/README.md) — API, modules, variables
- [`front/DOSSIER_TECHNIQUE.md`](front/DOSSIER_TECHNIQUE.md) — dossier technique détaillé
- [`DATABASE_DOC.md`](DATABASE_DOC.md) — description du schéma

## Règles à ne jamais casser

- Aucun fichier `.env` réel n'est versionné. Utilisez `.env.production.example`.
- La base ne se modifie pas au démarrage : les migrations ne tournent pas sur Render.
- Le backend reste la référence : chaque route vérifie permission et propriété.
- Les justificatifs KYC restent dans un stockage privé, jamais dans le front.
