-- Set the default for new events and rename the current contest if it still uses
-- the previous production title. Host-configured titles and older events stay as saved.
BEGIN;

ALTER TABLE events ALTER COLUMN name SET DEFAULT 'Tensor Touch Typing contest';

UPDATE events
SET name = 'Tensor Touch Typing contest',
    updated_at = NOW()
WHERE id = (SELECT id FROM events ORDER BY created_at DESC LIMIT 1)
  AND name = 'Tensor MacTober Touch Type Championship ''26';

COMMIT;
