/**
 * Schéma local SQLite (T1a — développement pur, remplace les tables `roster_*`).
 * Contient les 12 tables synchronisées par `GET /api/sync/pull`, le curseur
 * `sync_state`, et la file sortante `outbox` (jamais vidée sur `RESET`).
 */
export const SYNCED_LOCAL_TABLES = [
  'attendance',
  'grade',
  'evaluation',
  'enrollment',
  'timetable_slot',
  'time_period',
  'class_council',
  'class_subject',
  'classroom',
  'subject',
  'term',
  'academic_year',
] as const

export const LOCAL_MIGRATIONS = [
  {
    toVersion: 1,
    statements: [
      `CREATE TABLE sync_state (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL
      )`,
      `CREATE TABLE academic_year (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        start_date TEXT NOT NULL,
        end_date TEXT NOT NULL,
        is_current INTEGER NOT NULL DEFAULT 0
      )`,
      `CREATE TABLE term (
        id TEXT PRIMARY KEY,
        academic_year_id TEXT NOT NULL,
        name TEXT NOT NULL,
        start_date TEXT NOT NULL,
        end_date TEXT NOT NULL
      )`,
      `CREATE TABLE classroom (
        id TEXT PRIMARY KEY,
        academic_year_id TEXT NOT NULL,
        name TEXT NOT NULL
      )`,
      `CREATE TABLE subject (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        code TEXT
      )`,
      `CREATE TABLE class_subject (
        id TEXT PRIMARY KEY,
        classroom_id TEXT NOT NULL,
        subject_id TEXT NOT NULL,
        teacher_id TEXT,
        coefficient REAL NOT NULL DEFAULT 1
      )`,
      `CREATE TABLE class_council (
        id TEXT PRIMARY KEY,
        classroom_id TEXT NOT NULL,
        term_id TEXT NOT NULL,
        is_closed INTEGER NOT NULL DEFAULT 0
      )`,
      `CREATE TABLE time_period (
        id TEXT PRIMARY KEY,
        label TEXT NOT NULL,
        sort_order INTEGER NOT NULL,
        start_time TEXT NOT NULL,
        end_time TEXT NOT NULL,
        is_break INTEGER NOT NULL DEFAULT 0
      )`,
      `CREATE TABLE timetable_slot (
        id TEXT PRIMARY KEY,
        classroom_id TEXT NOT NULL,
        subject_id TEXT NOT NULL,
        teacher_id TEXT NOT NULL,
        period_id TEXT NOT NULL,
        day_of_week INTEGER NOT NULL
      )`,
      `CREATE TABLE enrollment (
        id TEXT PRIMARY KEY,
        classroom_id TEXT NOT NULL,
        student_id TEXT NOT NULL,
        status TEXT NOT NULL,
        matricule TEXT NOT NULL,
        first_name TEXT NOT NULL,
        last_name TEXT NOT NULL,
        avatar_url TEXT
      )`,
      `CREATE TABLE evaluation (
        id TEXT PRIMARY KEY,
        classroom_id TEXT NOT NULL,
        subject_id TEXT NOT NULL,
        term_id TEXT NOT NULL,
        type TEXT NOT NULL,
        title TEXT,
        coefficient REAL NOT NULL DEFAULT 1,
        max_score REAL NOT NULL DEFAULT 20,
        held_at TEXT,
        is_locked INTEGER NOT NULL DEFAULT 0,
        server_updated_at TEXT
      )`,
      `CREATE TABLE grade (
        id TEXT PRIMARY KEY,
        evaluation_id TEXT NOT NULL,
        enrollment_id TEXT NOT NULL,
        score REAL,
        status TEXT NOT NULL,
        remark TEXT,
        server_updated_at TEXT,
        UNIQUE (evaluation_id, enrollment_id)
      )`,
      `CREATE TABLE attendance (
        id TEXT PRIMARY KEY,
        enrollment_id TEXT NOT NULL,
        slot_id TEXT NOT NULL,
        date TEXT NOT NULL,
        status TEXT NOT NULL CHECK (status IN ('PRESENT','ABSENT','LATE','EXCUSED')),
        minutes_late INTEGER,
        note TEXT,
        server_updated_at TEXT,
        UNIQUE (enrollment_id, slot_id, date)
      )`,
      `CREATE TABLE outbox (
        entity_key TEXT PRIMARY KEY,
        operation_id TEXT NOT NULL UNIQUE,
        type TEXT NOT NULL,
        payload TEXT NOT NULL,
        base_updated_at TEXT,
        depends_on TEXT,
        created_at TEXT NOT NULL,
        rejected_reason TEXT
      )`,
    ],
  },
]
