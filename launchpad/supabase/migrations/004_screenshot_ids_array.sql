-- Add screenshot_ids array column
ALTER TABLE items ADD COLUMN screenshot_ids text[] DEFAULT NULL;

-- Backfill from existing screenshot_id
UPDATE items
SET screenshot_ids = ARRAY[screenshot_id]
WHERE screenshot_id IS NOT NULL;

-- Add GIN index for querying items with screenshots
CREATE INDEX idx_items_screenshot_ids ON items USING GIN (screenshot_ids);
