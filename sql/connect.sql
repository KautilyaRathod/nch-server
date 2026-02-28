USE nchfinal;

-- Quick connection check
SELECT DATABASE() AS current_database;

-- View recent business data
SELECT id, month, year, customer_name, process_name, total_pieces, total_amount
FROM business_data
ORDER BY year DESC, month ASC, customer_name ASC;
