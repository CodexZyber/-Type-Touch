-- Archive scores by advancing the event version. All existing rows start on board 0.
BEGIN;
ALTER TABLE events ADD COLUMN IF NOT EXISTS leaderboard_version INTEGER NOT NULL DEFAULT 0;
ALTER TABLE attempts ADD COLUMN IF NOT EXISTS leaderboard_version INTEGER NOT NULL DEFAULT 0;

CREATE OR REPLACE FUNCTION get_event_leaderboard(p_event_id UUID, p_round TEXT DEFAULT 'QUALIFIER')
RETURNS TABLE (
    rank BIGINT,
    participant_id UUID,
    name TEXT,
    student_id TEXT,
    best_wpm INTEGER,
    best_wpm_precise NUMERIC(6, 2),
    best_accuracy NUMERIC(5, 2),
    best_raw_wpm NUMERIC(6, 2),
    best_consistency NUMERIC(5, 2),
    best_attempt_id UUID,
    attempts_count BIGINT,
    last_attempt_at TIMESTAMPTZ
)
LANGUAGE sql
STABLE
AS $$
    WITH participant_best AS (
        SELECT
            p.id AS participant_id,
            p.name,
            p.student_id,
            a.id AS attempt_id,
            a.wpm_display AS best_wpm,
            a.wpm AS best_wpm_precise,
            a.accuracy AS best_accuracy,
            a.raw_wpm AS best_raw_wpm,
            a.consistency AS best_consistency,
            a.completed_at AS best_attempt_time,
            (SELECT COUNT(*) FROM attempts c
              WHERE c.participant_id = p.id AND c.event_id = p_event_id AND c.round = p_round
                AND c.leaderboard_version = e.leaderboard_version) AS attempts_count,
            ROW_NUMBER() OVER (
                PARTITION BY p.id
                ORDER BY a.wpm DESC, a.accuracy DESC, a.completed_at ASC
            ) AS rn
        FROM participants p
        JOIN attempts a ON a.participant_id = p.id AND a.event_id = p_event_id AND a.qualified = TRUE
        JOIN events e ON e.id = p_event_id
        WHERE p.event_id = p_event_id
          AND p.disqualified = FALSE
          AND a.round = p_round
          AND a.leaderboard_version = e.leaderboard_version
          AND (p_round <> 'FINAL' OR e.finalist_ids ? p.id::text)
          -- Only attempts made during the round's official window
          AND CASE WHEN p_round = 'FINAL'
                THEN (e.final_start_time IS NULL OR a.started_at >= e.final_start_time)
                 AND (e.final_end_time IS NULL OR a.completed_at <= (e.final_end_time + INTERVAL '5 seconds'))
                ELSE (e.start_time IS NULL OR a.started_at >= e.start_time)
                 AND (e.end_time IS NULL OR a.completed_at <= (e.end_time + INTERVAL '5 seconds'))
              END
    )
    SELECT
        DENSE_RANK() OVER (ORDER BY best_wpm_precise DESC, best_accuracy DESC, best_attempt_time ASC) AS rank,
        participant_id,
        name,
        student_id,
        best_wpm,
        best_wpm_precise,
        best_accuracy,
        best_raw_wpm,
        best_consistency,
        attempt_id AS best_attempt_id,
        attempts_count,
        best_attempt_time AS last_attempt_at
    FROM participant_best
    WHERE rn = 1
    ORDER BY rank ASC;
$$;
COMMIT;
