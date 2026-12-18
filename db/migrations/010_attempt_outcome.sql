-- A started test consumes one attempt even if the browser never returns.
-- Existing attempts retain their previous scores and qualification status.
ALTER TABLE attempts ADD COLUMN IF NOT EXISTS outcome TEXT NOT NULL DEFAULT 'SCORED'
  CHECK (outcome IN ('UNFINISHED', 'FORFEITED', 'SCORED'));
