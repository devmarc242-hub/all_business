# Mettre la base ALL BUSINESS sur Supabase

La base est en PostgreSQL. Trois fichiers SQL suffisent.

| Ordre | Fichier | Contenu |
|---|---|---|
| 1 | `supabase/01_schema.sql` | 79 tables, 237 index, 168 clés étrangères, 34 triggers, 3 fonctions |
| 2 | `supabase/02_seed.sql` | 12 rôles, 71 permissions, 191 liens rôle ↔ permission, 36 secteurs, paramètres, plan comptable |
| 3 | `supabase/03_premier_admin.sql` | Donne le rôle administrateur à votre compte |

Les fichiers 1 et 2 ont été exécutés sur un vrai PostgreSQL avant livraison :
436 instructions, 0 erreur.

## Étape 1 — Créer les tables

1. Ouvrez <https://supabase.com/dashboard/project/gzcstbnjhlylitplwvea>
2. Menu **SQL Editor** → **New query**
3. Ouvrez `supabase/01_schema.sql`, copiez tout, collez, cliquez **Run**
4. Attendez la fin (environ 10 secondes)

## Étape 2 — Ajouter les données de base

Répétez l'opération avec `supabase/02_seed.sql`.

Contrôle : menu **Table Editor**. Vous devez voir 79 tables. La table `roles` doit contenir 12 lignes et `permissions` 71 lignes.

## Étape 3 — Nommer votre administrateur

1. Sur le site, créez un compte avec votre e-mail.
2. Ouvrez `supabase/03_premier_admin.sql`.
3. Remplacez `remplacez-moi@exemple.com` par votre adresse (2 endroits).
4. Collez le fichier dans le SQL Editor, cliquez **Run**.
5. Déconnectez-vous, reconnectez-vous : le menu administrateur apparaît.

## Étape 4 — Relier le backend à la base

Dans Supabase : **Project Settings** → **Database** → **Connection string** → **URI**.

Copiez la chaîne, elle ressemble à ceci :

```
postgresql://postgres.gzcstbnjhlylitplwvea:MOT_DE_PASSE@aws-0-eu-west-1.pooler.supabase.com:6543/postgres
```

Créez le fichier `backend/.env` à partir de `backend/.env.example` et renseignez :

```
DATABASE_URL=postgresql://postgres.gzcstbnjhlylitplwvea:MOT_DE_PASSE@aws-0-eu-west-1.pooler.supabase.com:6543/postgres
DB_SSL=true
```

Le mot de passe est celui choisi à la création du projet Supabase. Il n'est plus
affiché ensuite ; utilisez **Reset database password** si vous l'avez perdu.

Ne mettez jamais ce mot de passe dans un message, un dépôt Git ou une capture d'écran.

## Clés Supabase

- `sb_publishable_…` : clé publique. Elle ne sert PAS à créer des tables.
- `sb_secret_…` / `service_role` : clé privée. Ne la partagez jamais.
- Le mot de passe de la base : privé aussi.

Les deux premiers fichiers n'ont besoin d'aucune clé.

## Régénérer les fichiers

Après une modification des migrations :

```bash
node scripts/fix-pg-migrations.mjs   # répare les fautes de conversion connues
node scripts/build-supabase-sql.mjs  # réécrit supabase/01_schema.sql et 02_seed.sql
```

Les sources sont dans `front/database/migrations-pg/` et `front/database/seeds-pg/`.
Le catalogue des secteurs est inséré dans le fichier 1, juste après la création de
la table `service_categories` : la migration 0029 en a besoin.
