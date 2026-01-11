/**
 * Migration Script: Hash existing plaintext passwords
 * 
 * Run this script ONCE after deploying bcrypt changes to hash all existing
 * plaintext passwords in the database.
 * 
 * Usage: node migrate_passwords.js
 * 
 * Prerequisites:
 * - DATABASE_URL environment variable must be set
 * - bcrypt must be installed (npm install bcrypt)
 */

import pg from 'pg';
import bcrypt from 'bcrypt';

const { Pool } = pg;

const DATABASE_URL = process.env.DATABASE_URL;
if (!DATABASE_URL) {
    console.error('❌ DATABASE_URL environment variable is required');
    process.exit(1);
}

const pool = new Pool({
    connectionString: DATABASE_URL,
    ssl: { rejectUnauthorized: false }
});

async function migratePasswords() {
    console.log('🔄 Starting password migration...\n');

    try {
        // 1. Get all users with plaintext passwords (not starting with $2b$)
        const result = await pool.query(`
            SELECT id, username, password FROM users 
            WHERE password NOT LIKE '$2b$%' AND password IS NOT NULL
        `);

        const usersToMigrate = result.rows;
        console.log(`📊 Found ${usersToMigrate.length} users with plaintext passwords\n`);

        if (usersToMigrate.length === 0) {
            console.log('✅ All passwords are already hashed. Nothing to do.');
            return;
        }

        // 2. Hash each password and update
        let successCount = 0;
        let errorCount = 0;

        for (const user of usersToMigrate) {
            try {
                const hashedPassword = await bcrypt.hash(user.password, 10);
                await pool.query(
                    'UPDATE users SET password = $1 WHERE id = $2',
                    [hashedPassword, user.id]
                );
                console.log(`  ✅ Migrated: ${user.username}`);
                successCount++;
            } catch (err) {
                console.error(`  ❌ Error migrating ${user.username}:`, err.message);
                errorCount++;
            }
        }

        console.log('\n📋 Migration Summary:');
        console.log(`   ✅ Successfully migrated: ${successCount}`);
        console.log(`   ❌ Errors: ${errorCount}`);
        console.log(`   📊 Total processed: ${usersToMigrate.length}`);

    } catch (err) {
        console.error('❌ Migration failed:', err.message);
        process.exit(1);
    } finally {
        await pool.end();
    }
}

migratePasswords();
