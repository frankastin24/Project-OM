/* 

HospCert V0.1

Copyright 2026 Fuseolution 
http://fuseolution.com

*/
import path from 'path';
import { fileURLToPath } from 'url';
import { initializeDB } from './fuseo/db.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const load = async () => {

    //Load environmentals

    global.__app_path = __dirname;
    await import('./fuseo/enviromentals.js');

    //Initialize Database

    await initializeDB();

    // Register models before syncing

    // Sync missing tables/columns safely (no alter)
    await global.db.sync();

    // Add new columns that may be missing from existing tables
    const migrations = [
        { table: 'customers', column: 'traderId',  definition: 'INT NOT NULL DEFAULT 1' },
        { table: 'jobs',      column: 'traderId',  definition: 'INT NOT NULL DEFAULT 1' },
        { table: 'jobs',      column: 'customerId', definition: 'INT NOT NULL DEFAULT 1' },
    ];
    for (const { table, column, definition } of migrations) {
        try {
            const [rows] = await global.db.query(
                `SELECT COUNT(*) AS cnt FROM INFORMATION_SCHEMA.COLUMNS
                 WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = :table AND COLUMN_NAME = :column`,
                { replacements: { table, column } }
            );
            if (rows[0].cnt === 0) {
                await global.db.query(`ALTER TABLE \`${table}\` ADD COLUMN \`${column}\` ${definition}`);
                console.log(`Migration applied: ${table}.${column}`);
            }
        } catch (e) {
            console.warn(`Migration skipped (${table}.${column}):`, e.message);
        }
    }

    //Load Routes

    await import('./routes.js');

    //Start Server

    await import('./fuseo/server.js');

}

load();








