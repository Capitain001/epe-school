// scripts/generate/db/constraints-schema.ts
// Dérive les noms de contraintes depuis prisma/schemas/*.prisma, sans base de données.
// Conventions Prisma (PostgreSQL) :
//   @unique / @@unique([a, b])  →  <Model>_<a>_<b>_key     (ou map: "…")
//   @relation(fields: [a, b])   →  <Model>_<a>_<b>_fkey    (ou map: "…")
// Les clés primaires et les index non uniques sont ignorés.
import type { PrismaSchema } from '../utils/prisma-schema.ts'

export function deriveConstraintNames(schema: PrismaSchema): { uniques: string[]; foreignKeys: string[] } {
  const uniques: string[] = []
  const foreignKeys: string[] = []
  for (const model of schema.models.values()) {
    for (const f of model.fields) {
      if (f.attrs.includes('@unique') && !f.isRelation) uniques.push(`${model.name}_${f.name}_key`)
      if (f.isRelation) {
        const rel = /@relation\(([^)]*)\)/.exec(f.attrs)?.[1]
        const cols = rel && /fields:\s*\[([^\]]+)\]/.exec(rel)?.[1]
        if (cols) {
          const map = /map:\s*"([^"]+)"/.exec(rel)?.[1]
          foreignKeys.push(map ?? `${model.name}_${cols.split(',').map((c) => c.trim()).join('_')}_fkey`)
        }
      }
    }
    for (const u of model.uniques) uniques.push(u.map ?? `${model.name}_${u.fields.join('_')}_key`)
  }
  return { uniques, foreignKeys }
}
