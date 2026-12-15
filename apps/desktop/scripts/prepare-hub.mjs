// Assemble le hub embarqué dans src-tauri/resources/hub :
//   - le build Next.js `standalone` (server.js + node_modules tracés) de apps/web
//   - .next/static et public/ (non inclus dans standalone)
//   - le binaire runtime (Node, version épinglée, empreinte vérifiée)
// Usage : bun run hub:prepare   (HUB_SKIP_WEB_BUILD=1 pour réutiliser un build existant,
//                                HUB_RUNTIME=<chemin> pour fournir son propre binaire Node)
import { createHash } from 'node:crypto'
import { spawnSync } from 'node:child_process'
import { chmodSync, cpSync, existsSync, lstatSync, mkdirSync, readFileSync, readdirSync, realpathSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { basename, dirname, join, relative, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

const NODE_VERSION = 'v24.11.0'

const here = dirname(fileURLToPath(import.meta.url))
const desktop = resolve(here, '..')
const web = resolve(desktop, '../web')
const out = join(desktop, 'src-tauri/resources/hub')
const cache = join(desktop, '.cache')

const TARGETS = {
  'win32-x64': { dist: 'win-x64', file: 'node.exe', ext: 'zip' },
  'linux-x64': { dist: 'linux-x64', file: 'node', ext: 'tar.xz' },
  'darwin-arm64': { dist: 'darwin-arm64', file: 'node', ext: 'tar.gz' },
}

function run(cmd, args, cwd) {
  const r = spawnSync(cmd, args, { cwd, stdio: 'inherit', shell: process.platform === 'win32' })
  if (r.status !== 0) throw new Error(`${cmd} ${args.join(' ')} a échoué`)
}

async function download(url) {
  const res = await fetch(url)
  if (!res.ok) throw new Error(`Téléchargement impossible (${res.status}) : ${url}`)
  return Buffer.from(await res.arrayBuffer())
}

// Récupère node(.exe) : archive officielle, SHA-256 vérifié avec SHASUMS256.txt de la même version
async function fetchRuntime() {
  const key = `${process.platform}-${process.arch}`
  const target = TARGETS[key]
  if (!target) throw new Error(`Plateforme non gérée (${key}) : fournir HUB_RUNTIME`)
  const cached = join(cache, `node-${NODE_VERSION}-${target.dist}-${target.file}`)
  if (existsSync(cached)) return cached

  const base = `https://nodejs.org/dist/${NODE_VERSION}`
  const archive = `node-${NODE_VERSION}-${target.dist}.${target.ext}`
  const sums = (await download(`${base}/SHASUMS256.txt`)).toString('utf8')
  const expected = sums.split('\n').find((l) => l.endsWith(`  ${archive}`))?.split(/\s+/)[0]
  if (!expected) throw new Error(`Empreinte introuvable pour ${archive}`)
  const data = await download(`${base}/${archive}`)
  const actual = createHash('sha256').update(data).digest('hex')
  if (actual !== expected) throw new Error(`Empreinte SHA-256 incorrecte pour ${archive}`)

  mkdirSync(cache, { recursive: true })
  const tmp = join(cache, archive)
  writeFileSync(tmp, data)
  const inner = `node-${NODE_VERSION}-${target.dist}/${target.ext === 'zip' ? '' : 'bin/'}${target.file}`
  // bsdtar (Windows 10+, macOS) et GNU tar extraient les trois formats
  run('tar', ['-xf', tmp, '-C', cache, inner])
  cpSync(join(cache, inner), cached)
  rmSync(join(cache, `node-${NODE_VERSION}-${target.dist}`), { recursive: true, force: true })
  rmSync(tmp)
  return cached
}

if (!process.env.HUB_SKIP_WEB_BUILD) run('bun', ['run', 'build'], web)

const standalone = join(web, '.next/standalone')
if (!existsSync(join(standalone, 'apps/web/server.js'))) {
  throw new Error('Build standalone introuvable : apps/web/.next/standalone/apps/web/server.js')
}

// Parcourt un dossier node_modules (gère les paquets @scope/nom) et appelle fn(nom, chemin)
function eachPackage(nmDir, fn) {
  if (!existsSync(nmDir)) return
  for (const name of readdirSync(nmDir)) {
    const p = join(nmDir, name)
    if (name.startsWith('@')) {
      for (const sub of readdirSync(p)) fn(`${name}/${sub}`, join(p, sub))
    } else {
      fn(name, p)
    }
  }
}

// Le bundler Tauri ignore les liens symboliques sous Windows (structure .bun de Bun) :
// on matérialise node_modules sans aucun lien symbolique tout en préservant les versions imbriquées.
function copyStandaloneWithoutSymlinks(standalone, out) {
  const bunSegment = `${sep}node_modules${sep}.bun`
  cpSync(standalone, out, {
    recursive: true,
    filter: (src) => {
      if (src === join(standalone, 'node_modules/.bun') || src.includes(`${bunSegment}${sep}`)) return false
      return !lstatSync(src).isSymbolicLink()
    },
  })

  const bunDir = join(standalone, 'node_modules/.bun')
  const hoisted = new Map()
  if (existsSync(bunDir)) {
    eachPackage(join(bunDir, 'node_modules'), (name, p) => hoisted.set(name, realpathSync(p)))
    for (const entry of readdirSync(bunDir)) {
      if (entry === 'node_modules') continue
      eachPackage(join(bunDir, entry, 'node_modules'), (name, p) => {
        if (!lstatSync(p).isSymbolicLink() && !hoisted.has(name)) hoisted.set(name, realpathSync(p))
      })
    }
  }

  function copyPackage(realSrc, destDir, stack) {
    cpSync(realSrc, destDir, { recursive: true, dereference: true })
    if (!realSrc.startsWith(bunDir + sep)) return
    const parent = dirname(realSrc)
    const bunNm = basename(parent) === 'node_modules' ? parent : dirname(parent)
    eachPackage(bunNm, (depName, depPath) => {
      if (!lstatSync(depPath).isSymbolicLink()) return
      const depReal = realpathSync(depPath)
      if (depReal === realSrc || stack.has(depReal)) return
      if (hoisted.get(depName) !== depReal) {
        copyPackage(depReal, join(destDir, 'node_modules', depName), new Set([...stack, depReal]))
      }
    })
  }

  for (const [name, realSrc] of hoisted) {
    copyPackage(realSrc, join(out, 'node_modules', name), new Set([realSrc]))
  }

  function resolveRemainingSymlinks(dir) {
    for (const ent of readdirSync(dir, { withFileTypes: true })) {
      const p = join(dir, ent.name)
      if (p === bunDir) continue
      if (ent.isSymbolicLink()) {
        const realSrc = realpathSync(p)
        const dest = join(out, relative(standalone, p))
        if (statSync(realSrc).isDirectory()) copyPackage(realSrc, dest, new Set([realSrc]))
        else {
          mkdirSync(dirname(dest), { recursive: true })
          cpSync(realSrc, dest)
        }
      } else if (ent.isDirectory()) {
        resolveRemainingSymlinks(p)
      }
    }
  }
  resolveRemainingSymlinks(standalone)
}

// Dossier propre, sauf .gitkeep
for (const name of readdirSync(out)) if (name !== '.gitkeep' && name !== '.gitignore') rmSync(join(out, name), { recursive: true, force: true })

copyStandaloneWithoutSymlinks(standalone, out)
cpSync(join(web, '.next/static'), join(out, 'apps/web/.next/static'), { recursive: true })
if (existsSync(join(web, 'public'))) cpSync(join(web, 'public'), join(out, 'apps/web/public'), { recursive: true })
// Variables locales du développeur : ne jamais les embarquer dans l'installateur
for (const name of readdirSync(join(out, 'apps/web'))) {
  if (name.startsWith('.env')) rmSync(join(out, 'apps/web', name))
}

const runtimeSrc = process.env.HUB_RUNTIME ?? (await fetchRuntime())
const runtimeName = process.platform === 'win32' ? 'node.exe' : 'node'
cpSync(runtimeSrc, join(out, runtimeName))
if (process.platform !== 'win32') chmodSync(join(out, runtimeName), 0o755)

const size = Number(readFileSync(join(out, 'apps/web/server.js')).length)
console.log(`Hub prêt : ${out} (server.js ${size} o, runtime ${runtimeName})`)
