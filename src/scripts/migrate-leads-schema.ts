import { db } from '../lib/db';

export async function migrateLeadsSchema() {
  try {
    // Check if identification_type column exists in leads table
    const tableInfo = db.prepare("PRAGMA table_info(leads)").all() as Array<{ name: string }>;
    const hasIdentificationType = tableInfo.some(column => column.name === 'identification_type');

    if (!hasIdentificationType) {
      console.log('Adding identification_type and identification_value columns to leads table...');
      
      // Add the new columns
      db.prepare(`
        ALTER TABLE leads 
        ADD COLUMN identification_type TEXT
      `).run();
      
      db.prepare(`
        ALTER TABLE leads 
        ADD COLUMN identification_value TEXT
      `).run();
      
      console.log('Successfully added identification_type and identification_value columns to leads table');
    } else {
      console.log('identification_type column already exists in leads table');
    }
  } catch (error) {
    console.error('Error during migration:', error);
    process.exit(1);
  }
}

migrateLeadsSchema();
