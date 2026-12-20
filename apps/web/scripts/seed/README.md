# Scripts de seed de développement (`apps/web/scripts/seed`)

> Réservés au développement local (`NODE_ENV !== 'production'`). Tous les scripts sont **idempotents** et supportent à la fois PostgreSQL (`DATABASE_URL`) et le hub local PGlite (`DB_DRIVER=pglite`).

## 1. Créer / réinitialiser un compte ADMIN de test (`seedTestAccount.ts`)

Crée les plans SaaS par défaut (`STARTER`…), un compte Better Auth actif (`mustChangePassword: false`), une école et son rattachement `ADMIN`. Si le compte existe déjà, son mot de passe est réinitialisé.

```powershell
# Depuis apps/web : valeurs par défaut (test@gmail.com / 12345678 / "Ecole Test")
bun run seed:test-account

# Ou avec paramètres personnalisés :
bun run seed:test-account admin@ecole.tg MonMotDePasse123 "Collège Démo"
```

## 2. Remplir l'école avec des données de démo (`seedDemoSchool.ts`)

Peuple une école déjà créée (année `2026-2027`, `Trimestre 1`, classe `6e A`, matières, salle, grille horaire, 5 séances lundi → vendredi, 5 élèves inscrits) :

```powershell
# Depuis apps/web :
bun run seed:demo test@gmail.com
```

## 3. Cibler la base PGlite du hub local (`bun dev:desktop`)

> [!IMPORTANT]
> Fermez d'abord l'application desktop (`bun dev:desktop`) avant de lancer un script sur PGlite : PGlite n'accepte qu'un seul processus à la fois sur le dossier de données.

```powershell
Set-Location apps/web
$env:DB_DRIVER = "pglite"
$env:PGLITE_DATA_DIR = "$env:APPDATA\io.epe.school\hub\data"

bun run hub:db:prepare
bun run seed:test-account
bun run seed:demo test@gmail.com
```

## 4. Cibler PostgreSQL / Neon (`DATABASE_URL`)

Assurez-vous que les migrations Prisma sont à jour sur `DATABASE_URL` (`bunx prisma migrate deploy`), puis lancez sans `DB_DRIVER` :

```powershell
Set-Location apps/web
Remove-Item Env:DB_DRIVER -ErrorAction SilentlyContinue
Remove-Item Env:PGLITE_DATA_DIR -ErrorAction SilentlyContinue

bun run seed:test-account
bun run seed:demo test@gmail.com
```
