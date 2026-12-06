const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const { pool } = require('../config/db');
const User = require('../models/User');

// Initial admin credentials come from the environment (ADMIN_EMAIL / ADMIN_PASSWORD).
// If ADMIN_PASSWORD is not set, a random one-time password is generated and printed once.
const DEFAULT_ADMIN_EMAIL = (process.env.ADMIN_EMAIL || 'admin@taskflow.com').toLowerCase();

// Function: createDefaultAdmin
// Triggered by: server.js startServer during startup (createDefaultAdmin())
// Purpose: Ensure an admin account exists on boot (creates one, or upgrades the default email to admin)
// Input: None (uses ADMIN_EMAIL / ADMIN_PASSWORD env vars)
// Database: SELECT COUNT of admins; SELECT user by default email; UPDATE role/status or INSERT new admin user
// Output: None; logs the result and (first time) the default credentials
const createDefaultAdmin = async () => {
    try {
        const result = await pool.query("SELECT COUNT(*) as count FROM users WHERE role = 'admin'");
        const adminExists = parseInt(result.rows[0].count);

        if (adminExists > 0) {
            console.log('✅ Admin account already exists');
            return;
        }

        const existingUser = await User.findByEmail(DEFAULT_ADMIN_EMAIL);

        if (existingUser) {
            await User.update(existingUser.id, { role: 'admin', status: 'active' });
            console.log('✅ Existing user upgraded to admin');
            return;
        }

        const envPassword = process.env.ADMIN_PASSWORD;
        const adminPassword = envPassword || crypto.randomBytes(12).toString('base64url');

        const salt = await bcrypt.genSalt(10);
        const hashedPassword = await bcrypt.hash(adminPassword, salt);

        await pool.query(
            `INSERT INTO users (name, email, password, role, status)
             VALUES ($1, $2, $3, 'admin', 'active')`,
            ['Admin', DEFAULT_ADMIN_EMAIL, hashedPassword]
        );

        console.log('✅ Default admin account created');
        console.log(`   Email: ${DEFAULT_ADMIN_EMAIL}`);
        if (envPassword) {
            console.log('   Password: (from ADMIN_PASSWORD env var)');
        } else {
            // Printed only once, on first creation. Set ADMIN_PASSWORD to avoid this.
            console.log(`   Generated one-time password: ${adminPassword}`);
            console.log('   ⚠️  Change this password after first login!');
        }

    } catch (error) {
        console.error('❌ Error creating default admin:', error.message);
    }
};

module.exports = { createDefaultAdmin };
