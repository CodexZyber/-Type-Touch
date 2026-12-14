#!/usr/bin/env bash
# Copies the AlgoSpace Labs student roster (email, name, roll number, section) into this
# app's student_roster table. Read-only on the algospace database; safe to re-run.
# Run on the VM:  bash import-algospace-roster.sh   (needs sudo)
set -euo pipefail
sudo -u postgres psql -d algospace -v ON_ERROR_STOP=1 -Atc "\copy (SELECT r.email, r.name, r.roll_number, s.name FROM roster r LEFT JOIN sections s ON s.id = r.section_id WHERE r.role = 'student') TO STDOUT" |
sudo -u postgres psql -d tensor_mactober -v ON_ERROR_STOP=1 -q \
  -c "CREATE TEMP TABLE incoming (email text, name text, student_id text, section text)" \
  -c "\copy incoming FROM pstdin" \
  -c "INSERT INTO student_roster (email, name, student_id, section)
      SELECT lower(btrim(email)), name, student_id, section FROM incoming WHERE btrim(email) <> ''
      ON CONFLICT (email) DO UPDATE SET name = EXCLUDED.name, student_id = EXCLUDED.student_id,
        section = EXCLUDED.section, imported_at = now()" \
  -c "SELECT count(*) || ' roster rows' FROM student_roster"
