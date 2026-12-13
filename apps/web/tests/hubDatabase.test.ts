import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { after, before, test } from "node:test";
import { applyHubDatabaseSetup, listPendingMigrations } from "../src/lib/database/applyHubDatabaseSetup.ts";
import { openPgliteDatabase } from "../src/lib/database/openPgliteDatabase.ts";
import { resolveDatabaseDriver } from "../src/lib/database/resolveDatabaseDriver.ts";

const prismaDir = path.join(process.cwd(), "prisma");
let dataDir: string;

before(async () => {
  dataDir = await mkdtemp(path.join(tmpdir(), "epe-hub-"));
});
after(async () => {
  await rm(dataDir, { recursive: true, force: true });
});

test("le driver par défaut reste Postgres", () => {
  assert.deepEqual(resolveDatabaseDriver({ DATABASE_URL: "postgresql://x" }), {
    driver: "pg",
    connectionString: "postgresql://x",
  });
});

test("le hub exige un dossier de données et refuse un driver inconnu", () => {
  assert.throws(() => resolveDatabaseDriver({ DB_DRIVER: "pglite" }), /PGLITE_DATA_DIR/);
  assert.throws(() => resolveDatabaseDriver({ DB_DRIVER: "sqlite" }), /inconnu/);
});

test("une migration appliquée puis modifiée est refusée", () => {
  const migration = { name: "init", sql: "", checksum: "b" };
  assert.throws(() => listPendingMigrations([migration], new Map([["init", "a"]])), /modifiée/);
  assert.deepEqual(listPendingMigrations([migration], new Map([["init", "b"]])), []);
});

test("le schéma complet s'applique une fois, persiste et garde ses contraintes", async () => {
  let db = openPgliteDatabase(dataDir);
  const applied = await applyHubDatabaseSetup(db, prismaDir);
  assert.ok(applied.includes("post-migrate/30_academic.sql"));
  await db.close();

  db = openPgliteDatabase(dataDir);
  assert.deepEqual(await applyHubDatabaseSetup(db, prismaDir), []);
  const { rows } = await db.query<{ conname: string }>(
    `SELECT conname FROM pg_constraint WHERE contype = 'x' ORDER BY conname`,
  );
  assert.ok(rows.some((row) => row.conname === "no_academic_year_overlap"));
  await db.close();
});
