USE nchfinal;

-- Reset newadmin password to: Admin123!
-- Run this in phpMyAdmin if login still fails (ensures the stored hash is correct).
UPDATE users
SET password = '$2a$10$cs.kpQNdnUagrlc/fgrQguO7B7bqDPRO5t7VVkWdzsewcOeaArl6K'
WHERE username = 'newadmin';
