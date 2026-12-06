// scripts/generate/service/cache.ts
// Enregistre un service dans le cache : entrée CACHE (key.ts) + import/spread du GRAPH (graph.ts).
// Idempotent : ne rajoute jamais une entrée déjà présente.
import fs from 'node:fs'
import { CACHE_GRAPH_FILE, CACHE_KEY_FILE, KEY_MARKER, LIFE_MAP, type LifeOption } from './config'

export type CacheStatus = 'added' | 'exists' | 'marker-missing' | 'file-missing'

export interface CacheRegistration {
  cacheKey: string // ex. "TEACHER_NOTE"
  slug: string // ex. "teacher-note"
  graphConst: string // ex. "TEACHER_NOTE_GRAPH"
  importPath: string // ex. "@/services/teacher-note/cache"
  life: LifeOption
  dryRun: boolean
}

export function registerKey(r: CacheRegistration): CacheStatus {
  if (!fs.existsSync(CACHE_KEY_FILE)) return 'file-missing'
  const src = fs.readFileSync(CACHE_KEY_FILE, 'utf8')
  if (new RegExp(`^\\s*${r.cacheKey}\\s*:\\s*key\\(`, 'm').test(src)) return 'exists'
  const m = KEY_MARKER.exec(src)
  if (!m) return 'marker-missing'
  const life = LIFE_MAP[r.life]
  const entry = `  ${r.cacheKey}: key("${r.slug}"${life ? `, CACHE_LIFE.${life}` : ''}),\n`
  const lineStart = src.lastIndexOf('\n', m.index) + 1
  if (!r.dryRun) fs.writeFileSync(CACHE_KEY_FILE, src.slice(0, lineStart) + entry + src.slice(lineStart))
  return 'added'
}

export function registerGraph(r: CacheRegistration): CacheStatus {
  if (!fs.existsSync(CACHE_GRAPH_FILE)) return 'file-missing'
  let src = fs.readFileSync(CACHE_GRAPH_FILE, 'utf8')
  const hasImport = src.includes(`import { ${r.graphConst} }`)
  const hasSpread = new RegExp(`\\.\\.\\.${r.graphConst}\\b`).test(src)
  if (hasImport && hasSpread) return 'exists'

  if (!hasImport) {
    const lines = src.split('\n')
    let last = -1
    lines.forEach((l, i) => { if (/^import .+ from ["'][^"']+["'];?\s*$/.test(l)) last = i })
    const sample = lines.find((l) => /^import .* from "@\/services\//.test(l)) ?? lines[last] ?? ''
    const q = sample.includes("'") && !sample.includes('"') ? "'" : '"'
    const semi = /;\s*$/.test(sample) ? ';' : ''
    lines.splice(last + 1, 0, `import { ${r.graphConst} } from ${q}${r.importPath}${q}${semi}`)
    src = lines.join('\n')
  }
  if (!hasSpread) {
    const start = src.indexOf('export const CACHE_GRAPH = {')
    const end = start === -1 ? -1 : src.indexOf('\n} as const', start)
    if (end === -1) return 'marker-missing'
    src = `${src.slice(0, end)}\n  ...${r.graphConst},${src.slice(end)}`
  }
  if (!r.dryRun) fs.writeFileSync(CACHE_GRAPH_FILE, src)
  return 'added'
}
