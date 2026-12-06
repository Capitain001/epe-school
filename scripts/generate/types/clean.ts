import fs from 'node:fs'
import { pickServiceDirs } from '../utils/services'
import { relativePath } from '../utils/root'
import { generatedTypesPath } from './generator'

const dryRun = process.argv.includes('--dry-run')
const services = pickServiceDirs(process.argv.slice(2))

if (services.length === 0) {
  console.error('Aucun service trouvé.')
  process.exitCode = 1
} else {
  for (const serviceDirectory of services) {
    const outputPath = generatedTypesPath(serviceDirectory)
    if (!fs.existsSync(outputPath)) continue
    if (!dryRun) fs.unlinkSync(outputPath)
    console.log(`${dryRun ? 'Suppression prévue' : 'Supprimé'} : ${relativePath(outputPath)}`)
  }
}
