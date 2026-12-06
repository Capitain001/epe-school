import fs from 'node:fs'
import { pickServiceDirs } from '../utils/services'
import { relativePath } from '../utils/root'
import { generatedTypesPath, renderGeneratedTypes } from './generator'

const services = pickServiceDirs(process.argv.slice(2))
let stale = false

for (const serviceDirectory of services) {
  const outputPath = generatedTypesPath(serviceDirectory)
  const actual = fs.existsSync(outputPath) ? fs.readFileSync(outputPath, 'utf8') : ''
  if (actual !== renderGeneratedTypes(serviceDirectory)) {
    stale = true
    console.error(`Types absents ou obsolètes : ${relativePath(outputPath)}`)
  } else {
    console.log(`Types à jour : ${relativePath(outputPath)}`)
  }
}

if (services.length === 0 || stale) process.exitCode = 1
