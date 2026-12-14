-- Phone collected with a structured delivery address.
-- Null on older orders and on checkouts that still send only the single Address string.
ALTER TABLE Orders ADD COLUMN Phone TEXT;
