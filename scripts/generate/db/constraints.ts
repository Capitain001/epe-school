// scripts/generate/db/constraints.ts
// Génère src/generated/db-constraints.ts : noms réels des contraintes uniques / clés étrangères
// (DATABASE_CONSTRAINTS) et la table de messages lue par tryConstraint (CONSTRAINT_ERROR).
// Les messages personnalisés se déclarent dans src/config/constraint-messages.ts.
//
//   bun run generate:db                  → depuis prisma/schemas/*.prisma (sans base, déterministe)
//   bun run generate:db --from-db        → depuis le catalogue Postgres (DATABASE_URL, base migrée)
//   bun run generate:db --check          → échoue si le fichier est obsolète (CI)
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { ROOT, relPath } from '../utils/root'
import { loadPrismaSchema } from '../utils/prisma-schema'
import { renderConstraintsModule, type ConstraintNames } from './constraints-render'
import { deriveConstraintNames } from './constraints-schema'
import { CONSTRAINT_MESSAGES } from '../../../src/config/constraint-messages'

const OUT = path.join(ROOT, 'src', 'generated', 'db-constraints.ts')
const args = process.argv.slice(2)

async function fromDatabase(): Promise<ConstraintNames> {
  const { PrismaPg } = await import('@prisma/adapter-pg')
  const { PrismaClient } = await import('../../../src/generated/prisma/client')
  if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL manquante (lancer avec --env-file=.env).')
  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }) })
  try {
    const uniques = await prisma.$queryRaw<{ name: string }[]>`
      SELECT i.relname AS name
      FROM pg_index x
      JOIN pg_class i ON i.oid = x.indexrelid
      JOIN pg_class t ON t.oid = x.indrelid
      JOIN pg_namespace n ON n.oid = t.relnamespace
      WHERE n.nspname NOT IN ('pg_catalog', 'information_schema') AND n.nspname NOT LIKE 'pg_%'
        AND x.indisunique AND NOT x.indisprimary AND x.indpred IS NULL`
    const foreignKeys = await prisma.$queryRaw<{ name: string }[]>`
      SELECT c.conname AS name
      FROM pg_constraint c
      JOIN pg_class t ON t.oid = c.conrelid
      JOIN pg_namespace n ON n.oid = t.relnamespace
      WHERE n.nspname NOT IN ('pg_catalog', 'information_schema') AND n.nspname NOT LIKE 'pg_%' AND c.contype = 'f'`
    if (uniques.length + foreignKeys.length === 0) throw new Error('Aucune contrainte trouvée : base vide ou non migrée.')
    return { uniques: uniques.map((r: { name: string }) => r.name), foreignKeys: foreignKeys.map((r: { name: string }) => r.name) }
  } finally {
    await prisma.$disconnect()
  }
}

async function main() {
  const useDb = args.includes('--from-db')
  const names = useDb ? await fromDatabase() : deriveConstraintNames(loadPrismaSchema())
  const tooLong = [...names.uniques, ...names.foreignKeys].filter((n) => n.length > 63)
  if (!useDb && tooLong.length) {
    console.warn(`⚠ ${tooLong.length} nom(s) > 63 caractères (Postgres tronque) — utiliser --from-db :\n  ${tooLong.join('\n  ')}`)
  }
  const rendered = renderConstraintsModule(
    names,
    useDb ? 'catalogue Postgres (index uniques non partiels + clés étrangères)' : 'prisma/schemas/*.prisma (conventions de nommage Prisma)',
    CONSTRAINT_MESSAGES,
  )

  if (args.includes('--check')) {
    const current = existsSync(OUT) ? readFileSync(OUT, 'utf8') : ''
    if (current !== rendered) {
      console.error(`${relPath(OUT)} est obsolète : lancer \`bun run generate:db\`.`)
      process.exit(1)
    }
    console.log(`${relPath(OUT)} est à jour.`)
    return
  }
  mkdirSync(path.dirname(OUT), { recursive: true })
  writeFileSync(OUT, rendered, 'utf8')
  console.log(`Généré : ${relPath(OUT)} (${new Set(names.uniques).size} uniques, ${new Set(names.foreignKeys).size} clés étrangères)`)
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
