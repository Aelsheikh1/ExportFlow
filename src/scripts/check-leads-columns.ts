import { db } from '../lib/db';

const columns = db.prepare("PRAGMA table_info(leads)").all();
console.log('Columns in leads table:');
console.log(columns.map(col => `${col.name} (${col.type})`).join('\n'));
