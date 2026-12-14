-- Zoho sign-in (AUTH_MODE=zoho): host emails and the student roster imported from AlgoSpace Labs.
-- Apply to an existing database with:
--   psql "$DATABASE_URL" -f db/migrations/008_zoho_login.sql
-- Fresh databases get this from db/init/001_schema.sql already.

-- Emails allowed into /admin. Managed from the admin dashboard; students.tensorschool.com is refused in code.
CREATE TABLE IF NOT EXISTS admin_emails (
    email TEXT PRIMARY KEY CHECK (email = lower(email)),
    added_by TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
INSERT INTO admin_emails (email, added_by) VALUES ('saurav@tensorschool.com', 'migration')
ON CONFLICT (email) DO NOTHING;

-- Name / roll number / section for students, used when a student first signs in with Zoho.
-- Filled by scripts/import-algospace-roster.sh; anyone on an allowed domain can sign in without a row here.
CREATE TABLE IF NOT EXISTS student_roster (
    email TEXT PRIMARY KEY CHECK (email = lower(email)),
    name TEXT,
    student_id TEXT,
    section TEXT,
    imported_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
