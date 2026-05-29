import { drizzle } from "drizzle-orm/sql-js";
import initSqlJs, { type Database as SqlJsDatabase } from "sql.js";
import { readFile, writeFile } from "fs/promises";
import path from "path";
import * as schema from "./schema";

let sqlJsDb: SqlJsDatabase | null = null;
let dbInstance: ReturnType<typeof drizzle> | null = null;

const DB_PATH = path.join(process.cwd(), "data", "certforge.db");

export async function getDb() {
  if (dbInstance) return dbInstance;
  await getRawDb();
  dbInstance = drizzle(sqlJsDb!, { schema });
  return dbInstance;
}

export async function getRawDb() {
  if (sqlJsDb) return sqlJsDb;
  const SQL = await initSqlJs();

  try {
    const dbBuffer = await readFile(DB_PATH);
    sqlJsDb = new SQL.Database(new Uint8Array(dbBuffer));
  } catch (error) {
    sqlJsDb = new SQL.Database();
    console.warn(`Could not load DB from ${DB_PATH}: ${error instanceof Error ? error.message : error}`);
    console.info("No existing database found, creating new in-memory instance.");
  }

  // Create certifications table if missing
  sqlJsDb.run(`CREATE TABLE IF NOT EXISTS certifications (
    id TEXT PRIMARY KEY,
    code TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL,
    description TEXT NOT NULL,
    created_at INTEGER NOT NULL
  )`);

  // Add cert_id to exam_domains if missing
  try {
    const domainCols = sqlJsDb.exec("PRAGMA table_info(exam_domains)");
    if (domainCols.length > 0) {
      const cols = domainCols[0].values.map((r) => r[1] as string);
      if (!cols.includes("cert_id")) {
        sqlJsDb.run("ALTER TABLE exam_domains ADD COLUMN cert_id TEXT");
      }
    }
  } catch {
    // exam_domains table may not exist yet
  }

  // Run migrations to add profile_id columns if missing
  try {
    const quizCols = sqlJsDb.exec("PRAGMA table_info(quiz_sessions)");
    if (quizCols.length > 0) {
      const cols = quizCols[0].values.map((r) => r[1] as string);
      if (!cols.includes("profile_id")) {
        sqlJsDb.run("ALTER TABLE quiz_sessions ADD COLUMN profile_id TEXT");
      }
      if (!cols.includes("domain_id")) {
        sqlJsDb.run("ALTER TABLE quiz_sessions ADD COLUMN domain_id TEXT");
      }
      if (!cols.includes("updated_at")) {
        sqlJsDb.run("ALTER TABLE quiz_sessions ADD COLUMN updated_at INTEGER");
      }
    }
  } catch {
    // quiz_sessions table may not exist yet
  }
  try {
    const progCols = sqlJsDb.exec("PRAGMA table_info(chapter_progress)");
    if (progCols.length > 0) {
      const cols = progCols[0].values.map((r) => r[1] as string);
      if (!cols.includes("profile_id")) {
        sqlJsDb.run("ALTER TABLE chapter_progress ADD COLUMN profile_id TEXT NOT NULL DEFAULT ''");
      }
      if (!cols.includes("updated_at")) {
        sqlJsDb.run("ALTER TABLE chapter_progress ADD COLUMN updated_at INTEGER");
      }
    }
    sqlJsDb.run("CREATE UNIQUE INDEX IF NOT EXISTS idx_chapter_progress_id_profile ON chapter_progress(id, profile_id)");
  } catch {
    // chapter_progress table may not exist yet
  }

  // Add updated_at to profiles, study_guides, questions if they exist
  for (const [table, col] of [["profiles", "updated_at"], ["study_guides", "updated_at"], ["questions", "updated_at"]] as const) {
    try {
      const info = sqlJsDb.exec(`PRAGMA table_info(${table})`);
      if (info.length > 0) {
        const cols = info[0].values.map((r) => r[1] as string);
        if (!cols.includes(col)) {
          sqlJsDb.run(`ALTER TABLE ${table} ADD COLUMN ${col} INTEGER`);
        }
      }
    } catch {
      // table may not exist yet
    }
  }

  // Create device_tokens table
  sqlJsDb.run(`CREATE TABLE IF NOT EXISTS device_tokens (
    id TEXT PRIMARY KEY,
    token TEXT NOT NULL UNIQUE,
    profile_id TEXT NOT NULL,
    device_name TEXT,
    status TEXT NOT NULL DEFAULT 'pending',
    created_at INTEGER NOT NULL,
    expires_at INTEGER,
    last_used_at INTEGER
  )`);

  // Create sync_metadata table (tracks last sync timestamps)
  sqlJsDb.run(`CREATE TABLE IF NOT EXISTS sync_metadata (
    id TEXT PRIMARY KEY,
    profile_id TEXT NOT NULL,
    data_type TEXT NOT NULL,
    last_synced_at INTEGER NOT NULL,
    hash TEXT,
    created_at INTEGER NOT NULL,
    updated_at INTEGER
  )`);

  return sqlJsDb;
}

// Export a function to save the database to disk
export async function saveDbToFile() {
  if (sqlJsDb) {
    const data = sqlJsDb.export();
    const buffer = Buffer.from(data);

    // Ensure directory exists
    const dir = path.dirname(DB_PATH);
    await import("fs").then(fs => fs.promises.mkdir(dir, { recursive: true }));

    await writeFile(DB_PATH, buffer);
    console.info(`Database saved to ${DB_PATH}`);
  }
}
