import fs from 'node:fs'
import path from 'node:path'
import { ROOT } from '../utils/root'
import { loadPrismaSchema } from '../utils/prisma-schema'
import { renderConstraints } from './constraints-render'

const outputPath = path.join(ROOT, 'src', 'generated', 'db-constraints.ts')
const expected = renderConstraints(loadPrismaSchema().uniqueConstraints)

if (process.argv.includes('--check')) {
  const actual = fs.existsSync(outputPath) ? fs.readFileSync(outputPath, 'utf8') : ''
  if (actual !== expected) {
    console.error('Les contraintes DB générées sont obsolètes. Lancez `bun run generate:db`.')
    process.exitCode = 1
  } else {
    console.log('Contraintes DB à jour.')
  }
} else {
  fs.mkdirSync(path.dirname(outputPath), { recursive: true })
  fs.writeFileSync(outputPath, expected)
  console.log(`Contraintes DB générées : ${path.relative(ROOT, outputPath)}`)
}
