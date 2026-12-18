-- Every issued paragraph has a unique reference across all scored attempts.
-- Keep this sequence when resetting rounds, contests, or leaderboards.
CREATE SEQUENCE IF NOT EXISTS contest_passage_number AS bigint START WITH 10000 NO CYCLE;
