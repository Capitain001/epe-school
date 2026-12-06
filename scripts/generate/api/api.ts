// scripts/generate/api/api.ts
/**
 * //scripts/generate/api/api.ts
 * api.ts — Régime B du skill service-api-index.
 *
 * Usage : bun run generate:api <service-path> [<service-path2> ...]
 * Exemple: bun run generate:api users/profile
 *          bun run generate:api entity
 *
 * Le chemin de service est relatif à src/services/.
 * Génère src/services/<service>/.api/index.json + une fiche par fn exportée.
 * Préserve les champs manuels (rules, why_ref, auth) s'ils existent déjà.
 */

import * as ts from "typescript";
import * as fs from "node:fs";
import * as path from "node:path";
import { execSync } from "node:child_process";
import { SCHOOL_ID_CHECK, PROJECT_LAYOUT } from "./config";
import { resolveServiceDir, toServiceId, findServiceApis } from "../utils/services";

// ── Chemins ───────────────────────────────────────────────────────────────────

// Les scripts se lancent depuis la racine du projet.
const ROOT = process.cwd();

// ── Types internes ────────────────────────────────────────────────────────────

interface CacheMeta {
  strategy: "use cache";
  tags: string[];
  life: string;
}

interface SchoolIdIssue {
  fn: string;
  kind: "error" | "warn";
  message: string;
}

interface ExtractedFn {
  name: string;
  fileRel: string;
  sig: string;
  layer: "db" | "action";
  kind: "query" | "mutation" | "server-action";
  composes: string[];
  calls: string[];
  // depsMap : fn cross-service → service propriétaire (relatif à src/services/)
  depsMap: Record<string, string>;
  cache?: CacheMeta;
  schoolIdIssues: SchoolIdIssue[];
}

// ── Utilitaires ───────────────────────────────────────────────────────────────

function relPath(abs: string): string {
  return path.relative(ROOT, abs).replace(/\\/g, "/");
}

function normalizeSpace(s: string): string {
  return (
    s
      .replace(/\s+/g, " ")
      // trailing commas before } or ) : `{ a, b, }` → `{ a, b }`
      .replace(/,(\s*[})])/g, "$1")
      // trailing semicolons before } in type literals : `string; }` → `string }`
      .replace(/;(\s*})/g, "$1")
      .trim()
  );
}

function getGitSha(): string {
  try {
    return execSync("git rev-parse --short HEAD", { cwd: ROOT })
      .toString()
      .trim();
  } catch {
    return "manual";
  }
}

function readJsonIfExists<T>(p: string): T | null {
  try {
    let content = fs.readFileSync(p, "utf8");
    // Strip UTF-8 BOM (PowerShell 5.1 Set-Content -Encoding UTF8 writes BOM)
    if (content.charCodeAt(0) === 0xfeff) content = content.slice(1);
    return JSON.parse(content) as T;
  } catch {
    return null;
  }
}

function writeJson(p: string, data: unknown): void {
  fs.mkdirSync(path.dirname(p), { recursive: true });
  fs.writeFileSync(p, JSON.stringify(data, null, 2) + "\n", "utf8");
}

function isExemptFn(fnName: string, fileRel: string): boolean {
  if ((SCHOOL_ID_CHECK.exemptFns as readonly string[]).includes(fnName)) return true;
  if (SCHOOL_ID_CHECK.exemptDirs.some((d) => fileRel.startsWith(d))) return true;
  return false;
}

// Dérivés de PROJECT_LAYOUT — seul config.ts connaît les noms réels des dossiers.
const DB_DIR = PROJECT_LAYOUT.dirNames.db;
const ACTIONS_DIR = PROJECT_LAYOUT.dirNames.actions;
const SERVICES_ROOT = PROJECT_LAYOUT.servicesRoot;
const SCHOOL_ID_FIELD = SCHOOL_ID_CHECK.fieldName;

const dbDirRe = new RegExp(`/${DB_DIR}/`);
const dbFileRe = new RegExp(`/${DB_DIR}\\.ts$`);
const actionsDirRe = new RegExp(`/${ACTIONS_DIR}/`);
const servicePathRe = new RegExp(
  `/${SERVICES_ROOT.replace(/\//g, "\\/")}\\/(.+?)\\/(${DB_DIR}\\/|${DB_DIR}\\.ts|${ACTIONS_DIR}\\/|${ACTIONS_DIR}\\.ts)`,
);

/** Extrait le chemin de service (relatif à src/services/) depuis le fichier déclaré d'une fn. */
function declFileToServicePath(declFile: string): string | null {
  const n = declFile.replace(/\\/g, "/");
  const m = n.match(servicePathRe);
  return m ? m[1] : null;
}

// Fichier d'une fn d'un service = fichier dans database/ ou database.ts = couche db
function isDbFile(absOrRel: string): boolean {
  const n = absOrRel.replace(/\\/g, "/");
  return dbDirRe.test(n) || dbFileRe.test(n);
}

// Fichier d'action = actions.ts (fichier unique) OU dossier actions/ (barrel)
function isActionsFile(absOrRel: string): boolean {
  const n = absOrRel.replace(/\\/g, "/");
  return actionsDirRe.test(n) || n.endsWith(`/${ACTIONS_DIR}.ts`);
}

// ── Création du programme TypeScript ─────────────────────────────────────────

function makeProgram(rootFiles: string[]): ts.Program {
  const opts: ts.CompilerOptions = {
    target: ts.ScriptTarget.ES2017,
    module: ts.ModuleKind.CommonJS,
    // Node10 = résolution classique Node — compatible standalone, gère baseUrl+paths
    moduleResolution: ts.ModuleResolutionKind.Node10,
    strict: true,
    esModuleInterop: true,
    resolveJsonModule: true,
    baseUrl: path.resolve(ROOT, PROJECT_LAYOUT.pathAlias.baseUrl),
    // PROJECT_LAYOUT est `as const` (tuples readonly) — ts.CompilerOptions.paths
    // attend des string[] mutables, d'où la recopie explicite par alias.
    paths: Object.fromEntries(
      Object.entries(PROJECT_LAYOUT.pathAlias.paths).map(([alias, targets]) => [
        alias,
        [...targets],
      ]),
    ) as Record<string, string[]>,
    skipLibCheck: true,
    noEmit: true,
    allowJs: true,
    jsx: ts.JsxEmit.ReactJSX,
  };
  return ts.createProgram(rootFiles, opts);
}

// ── Extraction de signature ───────────────────────────────────────────────────

function extractSig(
  node: ts.FunctionDeclaration,
  sf: ts.SourceFile,
  checker: ts.TypeChecker
): string {
  const params = node.parameters
    .map((p) => normalizeSpace(p.getText(sf)))
    .join(", ");

  let ret: string;
  if (node.type) {
    ret = normalizeSpace(node.type.getText(sf));
  } else {
    // Inféré : utiliser le type checker
    const type = checker.getTypeAtLocation(node);
    const sigs = checker.getSignaturesOfType(type, ts.SignatureKind.Call);
    if (sigs.length > 0) {
      const rType = checker.getReturnTypeOfSignature(sigs[0]);
      ret = checker.typeToString(rType);
    } else {
      ret = "unknown";
    }
  }

  return `(${params}) => ${ret}`;
}

// ── Détection du cache ('use cache' + cacheTag/cacheLife) ─────────────────────

function extractCache(body: ts.Block, sf: ts.SourceFile): CacheMeta | undefined {
  const first = body.statements[0];
  const hasDirective =
    !!first &&
    ts.isExpressionStatement(first) &&
    ts.isStringLiteral(first.expression) &&
    first.expression.text === "use cache";
  if (!hasDirective) return undefined;

  const tags: string[] = [];
  let life = "default";
  const visit = (node: ts.Node): void => {
    if (ts.isCallExpression(node) && ts.isIdentifier(node.expression)) {
      const name = node.expression.text;
      if (name === "cacheTag") for (const a of node.arguments) tags.push(normalizeSpace(a.getText(sf)));
      if (name === "cacheLife" && node.arguments[0]) life = normalizeSpace(node.arguments[0].getText(sf));
    }
    ts.forEachChild(node, visit);
  };
  ts.forEachChild(body, visit);
  return { strategy: "use cache", tags, life };
}

// ── Résolution des noms exportés d'un fichier ────────────────────────────────

function exportedNames(sf: ts.SourceFile): Set<string> {
  const names = new Set<string>();
  ts.forEachChild(sf, (node) => {
    const isExp = (n: ts.Node) =>
      (n as ts.FunctionDeclaration).modifiers?.some(
        (m) => m.kind === ts.SyntaxKind.ExportKeyword
      );
    if (ts.isFunctionDeclaration(node) && node.name && isExp(node)) {
      names.add(node.name.text);
    } else if (ts.isVariableStatement(node) && isExp(node)) {
      for (const d of node.declarationList.declarations) {
        if (ts.isIdentifier(d.name)) names.add(d.name.text);
      }
    }
  });
  return names;
}

// ── Collecte des appels sortants ──────────────────────────────────────────────

interface OutgoingRef {
  name: string;
  ownerService: string | null; // null = même service ou inconnu
}

function collectOutgoing(
  fn: ts.FunctionDeclaration,
  layer: "db" | "action",
  sf: ts.SourceFile,
  checker: ts.TypeChecker,
  localExported: Set<string>,
  currentServicePath: string
): OutgoingRef[] {
  const calls = new Map<string, OutgoingRef>(); // dédoublonnage par name
  const currentFile = sf.fileName.replace(/\\/g, "/");

  function resolveCall(expr: ts.Expression): OutgoingRef | null {
    let sym = checker.getSymbolAtLocation(expr);
    if (!sym) return null;
    if (sym.flags & ts.SymbolFlags.Alias) {
      try { sym = checker.getAliasedSymbol(sym); } catch { return null; }
    }

    const decl = sym.valueDeclaration ?? sym.declarations?.[0];
    if (!decl) return null;

    const declFile = decl.getSourceFile().fileName.replace(/\\/g, "/");

    if (declFile.includes("/node_modules/")) return null;
    if (!declFile.includes(`/${SERVICES_ROOT}/`)) return null;

    // Helper local non exporté → exclure (§6)
    if (declFile === currentFile && !localExported.has(sym.getName())) return null;

    if (layer === "db") {
      if (!isDbFile(declFile)) return null;
    } else {
      if (!isDbFile(declFile) && !isActionsFile(declFile)) return null;
    }

    const name = sym.getName();
    const ownerService = declFileToServicePath(declFile);
    // Null si même service ou non déductible
    const isSameService = ownerService === currentServicePath;
    return { name, ownerService: isSameService ? null : ownerService };
  }

  function visit(node: ts.Node): void {
    if (ts.isCallExpression(node)) {
      const expr = node.expression;

      if (ts.isIdentifier(expr)) {
        const ref = resolveCall(expr);
        if (ref && !calls.has(ref.name)) calls.set(ref.name, ref);
      } else if (ts.isPropertyAccessExpression(expr)) {
        const obj = expr.expression;
        if (
          ts.isPropertyAccessExpression(obj) &&
          ts.isIdentifier(obj.expression) &&
          obj.expression.text === "prisma"
        ) {
          // prisma call — skip
        } else {
          const ref = resolveCall(expr.name);
          if (ref && !calls.has(ref.name)) calls.set(ref.name, ref);
        }
      }
    }
    ts.forEachChild(node, visit);
  }

  if (fn.body) ts.forEachChild(fn.body, visit);
  return [...calls.values()];
}

// ── Assertion schoolId ───────────────────────────────────────────────────────────

const PRISMA_READ_METHODS = new Set([
  "findMany",
  "findFirst",
  "findUnique",
  "findFirstOrThrow",
  "findUniqueOrThrow",
  "aggregate",
  "count",
  "groupBy",
]);

function findSchoolIdAnywhere(node: ts.Node): boolean {
  // Chercher un identifiant ou une propriété nommée d'après SCHOOL_ID_FIELD
  if (ts.isIdentifier(node) && node.text === SCHOOL_ID_FIELD) return true;
  let found = false;
  ts.forEachChild(node, (c) => { if (!found) found = findSchoolIdAnywhere(c); });
  return found;
}

function whereSchoolIdStatus(
  callExpr: ts.CallExpression
): "present" | "nested" | "absent" {
  if (!callExpr.arguments.length) return "absent";
  const opts = callExpr.arguments[0];
  if (!ts.isObjectLiteralExpression(opts)) return "absent";

  const whereProp = opts.properties.find(
    (p) =>
      ts.isPropertyAssignment(p) &&
      ts.isIdentifier(p.name) &&
      p.name.text === "where"
  ) as ts.PropertyAssignment | undefined;

  if (!whereProp) return "absent";
  const whereVal = whereProp.initializer;
  if (!ts.isObjectLiteralExpression(whereVal)) return "absent";

  // Champ de scope en racine ? — gérer les deux formes : `schoolId: x`
  // (PropertyAssignment) et `{ schoolId }` shorthand (ShorthandPropertyAssignment)
  const atRoot = whereVal.properties.some(
    (p) =>
      (ts.isPropertyAssignment(p) && ts.isIdentifier(p.name) && p.name.text === SCHOOL_ID_FIELD) ||
      (ts.isShorthandPropertyAssignment(p) && p.name.text === SCHOOL_ID_FIELD)
  );
  if (atRoot) return "present";

  // Champ de scope quelque part dans toute la structure de l'appel (select/include/relations)
  return findSchoolIdAnywhere(opts) ? "nested" : "absent";
}

function checkSchoolId(
  fn: ts.FunctionDeclaration,
  fnName: string,
  fileRel: string
): SchoolIdIssue[] {
  if (!SCHOOL_ID_CHECK.enabled) return [];
  if (isExemptFn(fnName, fileRel) || !fn.body) return [];
  const field = SCHOOL_ID_FIELD;
  const issues: SchoolIdIssue[] = [];

  function visit(node: ts.Node): void {
    if (
      ts.isCallExpression(node) &&
      ts.isPropertyAccessExpression(node.expression)
    ) {
      const method = node.expression.name.text;
      if (
        PRISMA_READ_METHODS.has(method) &&
        ts.isPropertyAccessExpression(node.expression.expression)
      ) {
        const modelAccess = node.expression.expression;
        if (
          ts.isIdentifier(modelAccess.expression) &&
          modelAccess.expression.text === "prisma"
        ) {
          const model = modelAccess.name.text;

          // Exempter les modèles globaux (User, etc.)
          if ((SCHOOL_ID_CHECK.globalModels as readonly string[]).includes(model)) {
            ts.forEachChild(node, visit);
            return;
          }

          const isProfileModel = (SCHOOL_ID_CHECK.profileModels as readonly string[]).includes(model);
          const status = whereSchoolIdStatus(node);

          if (status === "absent") {
            issues.push({
              fn: fnName,
              kind: "warn",
              message: isProfileModel
                ? SCHOOL_ID_CHECK.messages.absentProfile(model, method, field)
                : SCHOOL_ID_CHECK.messages.absent(model, method, field),
            });
          } else if (status === "nested") {
            issues.push({
              fn: fnName,
              kind: "warn",
              message: isProfileModel
                ? SCHOOL_ID_CHECK.messages.nestedProfile(model, method, field)
                : SCHOOL_ID_CHECK.messages.nested(model, method, field),
            });
          }
        }
      }
    }
    ts.forEachChild(node, visit);
  }

  ts.forEachChild(fn.body, visit);
  return issues;
}

// ── Extraction des fns d'un fichier ──────────────────────────────────────────

function extractFile(
  sf: ts.SourceFile,
  checker: ts.TypeChecker,
  layer: "db" | "action",
  currentServicePath: string
): ExtractedFn[] {
  const results: ExtractedFn[] = [];
  const fileRel = relPath(sf.fileName);
  const localExp = exportedNames(sf);

  ts.forEachChild(sf, (node) => {
    if (!ts.isFunctionDeclaration(node) || !node.name) return;
    const isExp = node.modifiers?.some(
      (m) => m.kind === ts.SyntaxKind.ExportKeyword
    );
    if (!isExp) return;

    const name = node.name.text;
    const sig = extractSig(node, sf, checker);
    const outgoing = collectOutgoing(node, layer, sf, checker, localExp, currentServicePath);
    const cache = layer === "db" && node.body ? extractCache(node.body, sf) : undefined;
    const schoolIdIssues = checkSchoolId(node, name, fileRel);

    const kind: "query" | "mutation" | "server-action" =
      layer === "action"
        ? "server-action"
        : fileRel.includes(".mutations.")
        ? "mutation"
        : "query";

    // Noms seuls pour les champs JSON
    const outgoingNames = outgoing.map((r) => r.name);
    // depsMap : fn cross-service → service propriétaire (ownerService non null)
    const depsMap: Record<string, string> = {};
    for (const ref of outgoing) {
      if (ref.ownerService) depsMap[ref.name] = ref.ownerService;
    }

    results.push({
      name,
      fileRel,
      sig,
      layer,
      kind,
      composes: layer === "db" ? outgoingNames : [],
      calls: layer === "action" ? outgoingNames : [],
      depsMap,
      cache,
      schoolIdIssues,
    });
  });

  return results;
}

// ── Collecte des fichiers d'un service ───────────────────────────────────────

interface ServiceFiles {
  serviceAbs: string;
  apiDir: string;
  rootFiles: string[];
  actionFileSet: Set<string>;
}

/** Collecte les fichiers db/actions d'un service (sans créer de programme TS). */
function collectServiceFiles(servicePath: string): ServiceFiles | null {
  const serviceAbs = resolveServiceDir(servicePath);
  const apiDir = path.join(serviceAbs, ".api");

  if (!fs.existsSync(serviceAbs)) {
    console.error(`  ✗ Service introuvable : ${serviceAbs}`);
    return null;
  }

  const isSourceFile = (f: string) =>
    f.endsWith(".ts") &&
    !f.endsWith(".test.ts") &&
    !f.endsWith(".spec.ts") &&
    f !== "index.ts";

  const rootFiles: string[] = [];
  const dbDir = path.join(serviceAbs, DB_DIR);
  if (fs.existsSync(dbDir)) {
    fs
      .readdirSync(dbDir)
      .filter(isSourceFile)
      .forEach((f) => rootFiles.push(path.join(dbDir, f)));
  }
  // Fallback : <DB_DIR>.ts directement dans le répertoire service
  const dbTs = path.join(serviceAbs, `${DB_DIR}.ts`);
  if (!rootFiles.length && fs.existsSync(dbTs)) rootFiles.push(dbTs);

  // Couche action : dossier actions/ (barrel, symétrique à database/) OU actions.ts.
  const actionFileSet = new Set<string>();
  const actionsDir = path.join(serviceAbs, ACTIONS_DIR);
  if (fs.existsSync(actionsDir) && fs.statSync(actionsDir).isDirectory()) {
    fs
      .readdirSync(actionsDir)
      .filter(isSourceFile)
      .forEach((f) => {
        const abs = path.join(actionsDir, f);
        rootFiles.push(abs);
        actionFileSet.add(abs);
      });
  }
  const actionsTs = path.join(serviceAbs, `${ACTIONS_DIR}.ts`);
  if (fs.existsSync(actionsTs)) {
    rootFiles.push(actionsTs);
    actionFileSet.add(actionsTs);
  }

  return { serviceAbs, apiDir, rootFiles, actionFileSet };
}

// ── Génération d'un service (programme TS PARTAGÉ) ────────────────────────────

/**
 * Génère les index .api/ d'un service à partir d'un `ts.Program` **partagé** par
 * tous les services touchés. Crucial pour la perf : les libs (lib.es*.d.ts) et
 * `@prisma/client` ne sont parsées/type-checkées qu'une seule fois, au lieu d'un
 * Program (et donc d'un re-parse complet) par service.
 */
function generateServiceFromProgram(
  servicePath: string,
  files: ServiceFiles,
  program: ts.Program,
  checker: ts.TypeChecker,
  sha: string,
): boolean {
  const { apiDir, rootFiles, actionFileSet } = files;

  console.log(`\n── ${servicePath} ──────────────────────────`);
  console.log(`  Fichiers : ${rootFiles.map(relPath).join(", ")}`);

  // Extraire toutes les fns
  const allFns: ExtractedFn[] = [];
  const errors: SchoolIdIssue[] = [];
  const warns: SchoolIdIssue[] = [];

  for (const f of rootFiles) {
    const sf = program.getSourceFile(f);
    if (!sf) { console.warn(`  ⚠ Impossible de lire : ${relPath(f)}`); continue; }
    const layer: "db" | "action" = actionFileSet.has(f) ? "action" : "db";
    const fns = extractFile(sf, checker, layer, servicePath);
    allFns.push(...fns);
    for (const fn of fns) {
      for (const issue of fn.schoolIdIssues) {
        (issue.kind === "error" ? errors : warns).push(issue);
      }
    }
  }

  // Afficher tous les avertissements schoolId (non bloquants)
  const allIssues = [...warns, ...errors];
  for (const w of allIssues) {
    console.warn(`  ⚠ WARN [${w.fn}] ${w.message}`);
  }

  // Construire edges par inversion des arêtes sortantes
  const edges: Record<string, string[]> = {};
  for (const fn of allFns) edges[fn.name] = [];
  for (const fn of allFns) {
    const outgoing = [...fn.composes, ...fn.calls];
    for (const target of outgoing) {
      if (!edges[target]) edges[target] = [];
      if (!edges[target].includes(fn.name)) edges[target].push(fn.name);
    }
  }

  // Agréger deps cross-service (fn → service propriétaire)
  const deps: Record<string, string> = {};
  for (const fn of allFns) {
    Object.assign(deps, fn.depsMap);
  }

  // Écrire index.json
  const fns: Record<string, { f: string; layer: string; kind: string }> = {};
  for (const fn of allFns) {
    fns[fn.name] = { f: `.api/${fn.name}.json`, layer: fn.layer, kind: fn.kind };
  }

  writeJson(path.join(apiDir, "index.json"), {
    service: servicePath,
    path: `${relPath(files.serviceAbs)}/`,
    claude_md: "./CLAUDE.md",
    derived_at: sha,
    utils_dir: null,
    fns,
    edges,
    deps, // fn cross-service → service propriétaire, pour --check
  });
  console.log(`  ✓ index.json  (${allFns.length} fns)`);

  // Écrire les fiches individuelles
  for (const fn of allFns) {
    const fichePath = path.join(apiDir, `${fn.name}.json`);
    const existing = readJsonIfExists<Record<string, unknown>>(fichePath);

    // Champs dérivés
    const derived: Record<string, unknown> = {
      name: fn.name,
      file: fn.fileRel,
      sig: fn.sig,
    };
    if (fn.layer === "db") {
      if (fn.cache) derived.cache = fn.cache;
      derived.composes = fn.composes;
    } else {
      derived.calls = fn.calls;
    }

    // Champs manuels : préserver si existants, initialiser vides sinon
    const manual: Record<string, unknown> =
      fn.layer === "db"
        ? {
            rules: existing?.rules ?? [],
            why_ref: existing?.why_ref ?? "",
          }
        : {
            auth: existing?.auth ?? {},
            rules: existing?.rules ?? [],
            why_ref: existing?.why_ref ?? "",
          };

    writeJson(fichePath, { ...derived, ...manual });
    console.log(`  ✓ ${fn.name}.json`);
  }

  return true;
}

// ── Check cross-service ───────────────────────────────────────────────────────

interface IndexJson {
  service: string;
  fns: Record<string, { f: string; layer: string; kind: string }>;
  edges: Record<string, string[]>;
  deps?: Record<string, string>; // fn cross-service → service propriétaire
}

interface FicheJson {
  name: string;
  composes?: string[];
  calls?: string[];
}

/** Trouve tous les index.json des services indexés (src/services/ ou ailleurs sous src/). */
function findAllIndexFiles(): Array<{ servicePath: string; indexPath: string; index: IndexJson }> {
  return findServiceApis().flatMap(({ servicePath, indexPath }) => {
    const index = readJsonIfExists<IndexJson>(indexPath);
    return index ? [{ servicePath, indexPath, index }] : [];
  });
}

type EdgeState =
  | { status: "validated"; service: string; fn: string; ownerService: string }
  | { status: "unverified"; service: string; fn: string; ownerService: string }
  | { status: "dead_reference"; service: string; context: string; fn: string; ownerService: string };

export async function checkCrossService(): Promise<boolean> {
  const all = findAllIndexFiles();

  if (!all.length) {
    console.log("  Aucun index .api/ trouvé.");
    return true;
  }

  // Table : servicePath → Set<fnName> (uniquement services indexés)
  const indexedServices = new Map<string, Set<string>>();
  for (const { servicePath, index } of all) {
    indexedServices.set(servicePath, new Set(Object.keys(index.fns)));
  }

  const validated: EdgeState[] = [];
  const unverified: EdgeState[] = [];
  const dead: EdgeState[] = [];

  for (const { servicePath, indexPath, index } of all) {
    const apiDir = path.dirname(indexPath);
    const deps = index.deps ?? {};

    for (const [fnName, ownerService] of Object.entries(deps)) {
      const ownerFns = indexedServices.get(ownerService);

      if (!ownerFns) {
        // Owner non indexé → unverified, non bloquant
        unverified.push({ status: "unverified", service: servicePath, fn: fnName, ownerService });
        continue;
      }

      if (ownerFns.has(fnName)) {
        // Owner indexé + fn présente → validated
        validated.push({ status: "validated", service: servicePath, fn: fnName, ownerService });
      } else {
        // Owner indexé + fn absente → dead_reference, bloquant
        let context = "deps";
        for (const [caller, entry] of Object.entries(index.fns)) {
          const fichePath = path.join(apiDir, path.basename(entry.f));
          const fiche = readJsonIfExists<FicheJson>(fichePath);
          if (!fiche) continue;
          if (fiche.composes?.includes(fnName) || fiche.calls?.includes(fnName)) {
            context = caller;
            break;
          }
        }
        dead.push({ status: "dead_reference", service: servicePath, context, fn: fnName, ownerService });
      }
    }
  }

  // Afficher unverified (non bloquant)
  if (unverified.length) {
    console.log(`\n  ⚠ ${unverified.length} arête(s) non vérifiable(s) (service cible non indexé) :`);
    for (const u of unverified) {
      console.log(`    [${u.service}] "${u.fn}" → ${u.ownerService} (unverified — skip)`);
    }
  }

  if (dead.length) {
    console.error(`\n✗ ${dead.length} référence(s) cross-service morte(s) :\n`);
    for (const d of dead) {
      if (d.status !== "dead_reference") continue;
      console.error(`  [${d.service}] ${d.context} → "${d.fn}" (service: ${d.ownerService})`);
      console.error(`    → "${d.fn}" introuvable dans ${d.ownerService}/.api/index.json`);
      console.error(`    → Régénérer: bun run generate:api ${d.service}`);
    }
    return false;
  }

  const totalFns = [...indexedServices.values()].reduce((s, v) => s + v.size, 0);
  console.log(
    `\n✓ check cross-service : graphe cohérent` +
    ` (${totalFns} fns, ${all.length} services indexés` +
    ` | ${validated.length} validated, ${unverified.length} unverified)`
  );
  return true;
}

// ── Point d'entrée ────────────────────────────────────────────────────────────

async function main(): Promise<void> {
  const args = process.argv.slice(2);

  // Mode --check : valide la cohérence cross-service, ne génère rien
  if (args[0] === "--check") {
    console.log("\napi --check");
    const ok = await checkCrossService();
    process.exit(ok ? 0 : 1);
  }

  if (!args.length) {
    console.error("Usage:");
    console.error("  bun run generate:api <service-path> [...]   # générer");
    console.error("  bun run generate:api --check                 # valider le graphe");
    process.exit(1);
  }

  const sha = getGitSha();
  console.log(`\napi  derived_at=${sha}`);

  // Collecter les fichiers de TOUS les services AVANT de créer le programme :
  // on ne crée qu'UN SEUL ts.Program partagé → libs + @prisma/client parsées une
  // seule fois (le re-parse par service était le gros coût).
  const planned: Array<{ svc: string; files: ServiceFiles }> = [];
  const allRootFiles = new Set<string>();

  for (const arg of args) {
    const svc = toServiceId(resolveServiceDir(arg)); // id canonique, quelle que soit la saisie
    const files = collectServiceFiles(svc);
    if (!files) process.exit(1);
    if (!files.rootFiles.length) {
      console.warn(`\n── ${svc} ──────────────────────────`);
      console.warn(`  ⚠ Aucun fichier trouvé pour ${svc}`);
      continue;
    }
    planned.push({ svc, files });
    for (const f of files.rootFiles) allRootFiles.add(f);
  }

  if (!planned.length) {
    console.log("\n✓ Génération terminée (rien à indexer)");
    return;
  }

  const program = makeProgram([...allRootFiles]);
  const checker = program.getTypeChecker();

  for (const { svc, files } of planned) {
    const ok = generateServiceFromProgram(svc, files, program, checker, sha);
    if (!ok) process.exit(1);
  }

  console.log("\n✓ Génération terminée");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});