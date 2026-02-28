CREATE DATABASE IF NOT EXISTS business_ai;
USE business_ai;

CREATE TABLE IF NOT EXISTS business_data (
  id INT AUTO_INCREMENT PRIMARY KEY,
  month VARCHAR(20) NOT NULL,
  year INT NOT NULL,
  customer_name VARCHAR(255) NOT NULL,
  process_name VARCHAR(255) NOT NULL,
  total_pieces INT NOT NULL,
  total_amount DECIMAL(12,2) NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_month_year (month, year),
  INDEX idx_customer (customer_name),
  INDEX idx_process (process_name)
);

-- Sample data
INSERT INTO business_data (
  month,
  year,
  customer_name,
  process_name,
  total_pieces,
  total_amount
) VALUES (
  "January",
  2024,
  "Caratlane Trading Private Limited",
  "Gold Hallmarking",
  3472,
  156240.00
);
