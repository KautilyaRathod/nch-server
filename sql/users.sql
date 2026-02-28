USE nchfinal;

CREATE TABLE IF NOT EXISTS users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  username VARCHAR(100) NOT NULL UNIQUE,
  password VARCHAR(255) NOT NULL,
  role ENUM("admin", "user") NOT NULL DEFAULT "user",
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

INSERT INTO users (username, password, role) VALUES
  ("admin", "$2a$10$z5XCDcDqkVBnXkhsuRNN7OhJrW0VH4E3Jtg.ijOpPxXlpbWGuzKKu", "admin"),
  ("user", "$2a$10$8HJEPgUnB6RFmMmYo9RtF.ati5YAnD0Pyj9PU/tcDhWksvJVAe7ai", "user"),
  ("newadmin", "$2a$10$cs.kpQNdnUagrlc/fgrQguO7B7bqDPRO5t7VVkWdzsewcOeaArl6K", "admin")
ON DUPLICATE KEY UPDATE
  password = VALUES(password),
  role = VALUES(role);

-- To update a single user password (replace hash):
-- UPDATE users SET password = '$2a$10$...' WHERE username = 'admin';
