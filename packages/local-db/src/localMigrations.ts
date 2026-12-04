/** Ne jamais modifier une version publiée : en ajouter une nouvelle. */
export const LOCAL_MIGRATIONS = [
  {
    toVersion: 1,
    statements: [
      `CREATE TABLE attendance (
        id TEXT PRIMARY KEY,
        enrollment_id TEXT NOT NULL,
        slot_id TEXT NOT NULL,
        date TEXT NOT NULL,
        status TEXT NOT NULL CHECK (status IN ('PRESENT','ABSENT','LATE','EXCUSED')),
        minutes_late INTEGER,
        note TEXT,
        UNIQUE (enrollment_id, slot_id, date)
      )`,
      `CREATE TABLE outbox (
        entity_key TEXT PRIMARY KEY,
        operation_id TEXT NOT NULL UNIQUE,
        type TEXT NOT NULL,
        payload TEXT NOT NULL,
        created_at TEXT NOT NULL,
        rejected_reason TEXT
      )`,
    ],
  },
  {
    toVersion: 2,
    statements: [
      `CREATE TABLE roster_slot (
        id TEXT PRIMARY KEY, classroom_id TEXT NOT NULL, classroom_name TEXT NOT NULL,
        subject_name TEXT NOT NULL, day_of_week INTEGER NOT NULL,
        start_time TEXT NOT NULL, end_time TEXT NOT NULL
      )`,
      `CREATE TABLE roster_enrollment (
        id TEXT PRIMARY KEY, classroom_id TEXT NOT NULL, matricule TEXT NOT NULL,
        first_name TEXT NOT NULL, last_name TEXT NOT NULL
      )`,
    ],
  },
  {
    toVersion: 3,
    statements: [
      'ALTER TABLE attendance ADD COLUMN server_updated_at TEXT',
      'ALTER TABLE outbox ADD COLUMN base_updated_at TEXT',
    ],
  },
]
