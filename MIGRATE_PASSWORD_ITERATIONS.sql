-- Apply ONCE to an existing D1 database before deploying the password-hash upgrade.
-- Existing hashes were generated with PBKDF2-HMAC-SHA256/100,000 iterations.
-- Keep that value until the account next logs in; login.js then rehashes it to 600,000.
ALTER TABLE users ADD COLUMN password_iterations INTEGER NOT NULL DEFAULT 100000;
