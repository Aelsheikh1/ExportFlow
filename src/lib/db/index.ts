
import { drizzle, BetterSQLite3Database } from 'drizzle-orm/better-sqlite3';
import Database from 'better-sqlite3';
import * as schema from './schema';
import path from 'path';
import fs from 'fs';

// --- Robust Singleton Pattern for Database Connection ---
declare global {
  // allow global `var` declarations
  // eslint-disable-next-line no-var
  var dbInstance: BetterSQLite3Database<typeof schema> | undefined;
  // eslint-disable-next-line no-var
  var sqliteInstance: Database.Database | undefined;
}

const applyMigrations = (db: Database.Database) => {
    console.log("Checking database schema for required columns...");
    const tablesToMigrate = ['leads', 'clients'];
    
    for (const table of tablesToMigrate) {
        try {
            const columns = db.prepare(`PRAGMA table_info(${table})`).all() as { name: string }[];
            const columnNames = columns.map(c => c.name);

            if (!columnNames.includes('identification_type')) {
                console.log(`MIGRATING: Adding 'identification_type' to '${table}' table...`);
                db.exec(`ALTER TABLE ${table} ADD COLUMN identification_type TEXT`);
            }
            if (!columnNames.includes('identification_value')) {
                console.log(`MIGRATING: Adding 'identification_value' to '${table}' table...`);
                db.exec(`ALTER TABLE ${table} ADD COLUMN identification_value TEXT`);
            }
        } catch (e: any) {
            // Ignore "no such table" errors during initial setup
            if (!e.message.includes('no such table')) {
                console.error(`Failed to migrate table '${table}':`, e);
            }
        }
    }
     console.log("Schema migration check complete.");
};

const getDbInstance = () => {
    const dbPath = path.join(process.cwd(), '.data');
    if (!fs.existsSync(dbPath)) {
        fs.mkdirSync(dbPath, { recursive: true });
    }
    const dbFilePath = path.join(dbPath, 'sqlite.db');
    
    if (process.env.NODE_ENV === 'production') {
        if (!global.sqliteInstance) {
            console.log("Creating new production database connection...");
            global.sqliteInstance = new Database(dbFilePath);
            global.sqliteInstance.pragma('journal_mode = WAL');
            global.sqliteInstance.exec('PRAGMA foreign_keys = ON;');
            applyMigrations(global.sqliteInstance);
        }
        return global.sqliteInstance;
    }

    if (!global.sqliteInstance) {
        console.log("Creating new development database connection...");
        global.sqliteInstance = new Database(dbFilePath);
        global.sqliteInstance.pragma('journal_mode = WAL');
        global.sqliteInstance.exec('PRAGMA foreign_keys = ON;');
        applyMigrations(global.sqliteInstance);
    }
    return global.sqliteInstance;
}

const getDrizzleInstance = (sqlite: Database.Database) => {
     if (process.env.NODE_ENV === 'production') {
        if (!global.dbInstance) {
            console.log("Creating new production drizzle instance...");
            global.dbInstance = drizzle(sqlite, { schema });
        }
        return global.dbInstance;
    }
    if (!global.dbInstance) {
        console.log("Creating new development drizzle instance...");
        global.dbInstance = drizzle(sqlite, { schema });
    }
    return global.dbInstance;
}

const sqlite = getDbInstance();
export const db = getDrizzleInstance(sqlite);
export const getSqlite = () => sqlite;
