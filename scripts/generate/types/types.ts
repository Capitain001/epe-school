import fs from 'node:fs'
import { pickServiceDirs } from '../utils/services'
import { relativePath } from '../utils/root'
import { generatedTypesPath, renderGeneratedTypes } from './generator'

const services = pickServiceDirs(process.argv.slice(2))
if (services.length === 0) {
  console.error('Aucun service trouvé.')
  process.exitCode = 1
} else {
  for (const serviceDirectory of services) {
    const outputPath = generatedTypesPath(serviceDirectory)
    fs.writeFileSync(outputPath, renderGeneratedTypes(serviceDirectory))
    console.log(`Types générés : ${relativePath(outputPath)}`)
  }
}
