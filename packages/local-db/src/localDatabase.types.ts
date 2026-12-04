export type SqlValue = string | number | null
export type SqlStatement = { sql: string; values: SqlValue[] }

/** Contrat unique : une implémentation par coque (Capacitor, desktop, tests). */
export interface LocalDatabase {
  query<TRow>(statement: SqlStatement): Promise<TRow[]>
  /** Tout passe ou rien ne passe. */
  runInTransaction(statements: SqlStatement[]): Promise<void>
}
