// src/lib/database/applyHubDatabaseSetup.ts
// Met la base du hub à niveau : migrations Prisma pas encore jouées, puis prisma/post-migrate/*.sql.
import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import type { PGlite } from "@electric-sql/pglite";

export type SqlScript = { name: string; sql: string; checksum: string };

async function readSqlScript(name: string, file: string): Promise<SqlScript> {
  const sql = await readFile(file, "utf8");
  return { name, sql, checksum: createHash("sha256").update(sql).digest("hex") };
}

export async function readMigrationScripts(prismaDir: string): Promise<SqlScript[]> {
  const root = path.join(prismaDir, "migrations");
  const folders = (await readdir(root, { withFileTypes: true }))
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort();
  return Promise.all(folders.map((name) => readSqlScript(name, path.join(root, name, "migration.sql"))));
}

export async function readPostMigrateScripts(prismaDir: string): Promise<SqlScript[]> {
  const root = path.join(prismaDir, "post-migrate");
  if (!existsSync(root)) return [];
  const files = (await readdir(root)).filter((file) => file.endsWith(".sql")).sort();
  return Promise.all(files.map((file) => readSqlScript(`post-migrate/${file}`, path.join(root, file))));
}

/** Refuse une migration déjà appliquée puis modifiée : la base ne correspondrait plus au schéma. */
export function listPendingMigrations(migrations: SqlScript[], applied: Map<string, string>): SqlScript[] {
  return migrations.filter((migration) => {
    const checksum = applied.get(migration.name);
    if (checksum === undefined) return true;
    if (checksum !== migration.checksum) throw new Error(`Migration modifiée après application : ${migration.name}`);
    return false;
  });
}

async function applySqlScript(db: PGlite, script: SqlScript): Promise<void> {
  await db.transaction(async (tx) => {
    await tx.exec(script.sql);
    await tx.query(
      `INSERT INTO "_hub_sql" ("name", "checksum") VALUES ($1, $2)
       ON CONFLICT ("name") DO UPDATE SET "checksum" = EXCLUDED."checksum", "appliedAt" = now()`,
      [script.name, script.checksum],
    );
  });
}

export async function applyHubDatabaseSetup(db: PGlite, prismaDir: string): Promise<string[]> {
  await db.exec(
    `CREATE TABLE IF NOT EXISTS "_hub_sql" (
       "name" text PRIMARY KEY, "checksum" text NOT NULL, "appliedAt" timestamptz NOT NULL DEFAULT now())`,
  );
  const { rows } = await db.query<{ name: string; checksum: string }>(`SELECT "name", "checksum" FROM "_hub_sql"`);
  const applied = new Map(rows.map((row) => [row.name, row.checksum]));

  const migrations = listPendingMigrations(await readMigrationScripts(prismaDir), applied);
  for (const migration of migrations) await applySqlScript(db, migration);

  // Scripts idempotents : rejoués s'ils ont changé ou si une migration a pu toucher leurs tables.
  const postMigrate = (await readPostMigrateScripts(prismaDir)).filter(
    (script) => migrations.length > 0 || applied.get(script.name) !== script.checksum,
  );
  for (const script of postMigrate) await applySqlScript(db, script);

  return [...migrations, ...postMigrate].map((script) => script.name);
}
