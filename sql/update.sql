USE nchfinal;

-- Example update: adjust amount and pieces for a specific customer/process/month/year
UPDATE business_data
SET total_pieces = 3600,
    total_amount = 165000.00
WHERE month = "January"
  AND year = 2024
  AND customer_name = "Caratlane Trading Private Limited"
  AND process_name = "Gold Hallmarking";

-- Example update by ID
-- UPDATE business_data SET total_amount = 175000.00 WHERE id = 1;
