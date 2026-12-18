# Tensor School Typing Championship

> ### ⌨️ Students: [take the contest here → tensor-typing.98-70-53-61.sslip.io](https://tensor-typing.98-70-53-61.sslip.io/contest)
>
> 1. Open the link on a laptop and click **Sign in**.
> 2. Follow the school sign-in prompt.
> 3. Choose **Start fullscreen test** and keep that window active. Losing browser focus, leaving fullscreen or refreshing uses an attempt and forfeits the score.
> 4. Type the passage as fast and accurately as you can. You need **85% accuracy** to rank.
> 5. See where you stand on the **[live leaderboard](https://tensor-typing.98-70-53-61.sslip.io/leaderboard)**.
>
> Lost your login? Ask your host. Signing in on a new device signs you out of the old one.

> **Type fast. Type clean. Climb the leaderboard.**

A production-ready event competition web application designed specifically for the organisation-wide **Tensor MacTober Typing Championship**, accommodating **180+ concurrent participants** with server-authoritative timing, live Realtime leaderboard, anti-cheat validation, and an interactive Host Control Center.

---

## 🏆 Key Features

- **Dark mode** follows the device appearance until you choose a theme with the moon or sun in the navigation. This browser remembers your choice across pages and visits.
- **Typing Playground** at `/playground` is open without sign-in or a live event. Choose words or sentences, then start typing. Endless mode keeps adding text until you finish. Timed rounds last 30, 60, or 120 seconds. Switching tabs pauses practice. Scores stay in the current tab and never use contest attempts or affect rankings. Run `npm run test:practice` to check timing and scoring.
- **Server-Authoritative Timing**: Synchronized event countdown based on PostgreSQL/Server time. Prevents client-clock manipulation, rejects late submissions, and caps tests that begin with `< 60s` remaining in the event.
- **85% Accuracy Qualification Threshold**: Attempts with `< 85%` accuracy are marked unranked, but preserved in the database for analytics.
- **Personal Best Engine**: Students can take unlimited attempts during the 1-hour window. Only their single best qualifying score is ranked (highest WPM, tie-breaker: higher accuracy, then earlier submission). A lower score never overwrites a personal best.
- **Apple-Inspired Interface**: Dark/light neutral palette (`#0B0C0E`), glassmorphism, subtle mechanical keycap styling, glowing SF-style indicators.
- **Event Anti-Cheat**: Disabled paste, passage copy prevention, keystroke verification, and server-side recalculated metrics.
- **Live Realtime Leaderboard**: Instant updates without page refresh, distinct Top 2 Grand Finalist highlights (`🥇`, `🥈`).
- **Host / Admin Control Center**: Big status dashboard, event triggers (Start, Pause, End, Reset), dynamic passage editor, participant search, complete attempt logs, reason-based disqualification & reinstatement, CSV exports (Leaderboard & All Attempts), and Demo Mode with activity simulator.
- **Grand Final 1v1 Showdown**: Dedicated `/final` route for the top 2 qualifying finalists.

---

## 🛠 Tech Stack

- **Framework**: Next.js 14 (App Router)
- **Language**: TypeScript
- **Styling**: Tailwind CSS, PostCSS, Lucide Icons
- **Database**: PostgreSQL via `pg`
- **Realtime**: Server-Sent Events (`/api/live`), with polling as a fallback
- **Deployment**: Next.js standalone build under systemd, behind nginx

---

## 1. How to Install

```bash
# Clone the repository
cd "Touch Type Event"

# Install dependencies
npm install
```

---

## 2. Environment Variables

Create a `.env.local` file in the root of your project:

```bash
cp .env.example .env.local
```

Configure the following variables:

```ini
POSTGRES_PASSWORD=
DATABASE_URL=postgres://tensor:<POSTGRES_PASSWORD>@localhost:5432/tensor

# Admin Authentication (Generated securely via npm run admin:setup)
ADMIN_USERNAME=
ADMIN_PASSWORD_HASH=
ADMIN_SESSION_SECRET=

# Application URL
NEXT_PUBLIC_APP_URL=http://localhost:3000
```

> **Note**: Without `DATABASE_URL` the app runs on an in-memory store (per process, lost on restart). Use Postgres for real events.

---

## 3. Database

Start Postgres with Docker Compose. On first start it applies `db/init/001_schema.sql` (tables, `get_server_time()`, `get_event_leaderboard()` and the seed event):

```bash
docker compose --env-file .env.local up -d db
```

On an existing database, apply new files from `db/migrations/` in order with `psql`.

---

## 4. How to Run Locally

```bash
# Start Next.js development server
npm run dev
```

Visit [`http://localhost:3000`](http://localhost:3000) in your browser.

- **Landing Page**: [`http://localhost:3000`](http://localhost:3000)
- **Contest Arena**: [`http://localhost:3000/contest`](http://localhost:3000/contest)
- **Live Leaderboard**: [`http://localhost:3000/leaderboard`](http://localhost:3000/leaderboard)
- **Grand Final**: [`http://localhost:3000/final`](http://localhost:3000/final)
- **Host Dashboard**: [`http://localhost:3000/admin`](http://localhost:3000/admin)

---

## 5. How to Authenticate as Host/Admin

1. Run `npm run admin:setup` to generate your initial secure admin credentials.
2. Navigate to [`/admin`](http://localhost:3000/admin).
3. Enter your generated admin username and password.
4. A cryptographically signed HTTP-only secure session cookie will authenticate you.

---

### Student sign-in with school email and a contest password

Students use their rostered email address from `students.tensorschool.com`, `tensorschool.com`, or `algouniversity.com`. Hosts can issue contest passwords with the roster command below. Existing passwords are kept when the roster is imported again. Share each newly issued password privately with its student.

```bash
npm run students:add -- --file /path/to/students.tsv --out /path/to/private/credentials.csv
```

The tab-separated roster contains the internal username, full name, student ID, school email, and optional section. Students enter the email address from the `email` column when they sign in.

---

## 6. How to Start an Event (Host Workflow)

1. Open `/admin`.
2. In the **Official Passage & Parameters** card:
   - Verify event duration (e.g., `60` minutes).
   - Verify typing test duration (e.g., `60` seconds).
   - Verify minimum accuracy threshold (`85.0%`).
   - Choose generated passages or provide custom source text.
   - Click **Save Configuration**.
3. When ready to commence, click **START EVENT**.
4. The status turns to `● LIVE`, the countdown timer begins, and participants at `/contest` are unlocked to take attempts.
5. If you need to test the flow rapidly before the real event, enable **DEMO MODE** (sets 5-minute event & 10-second test) and click **Simulate Test Participants**.
6. When the 60 minutes expire (or when the host clicks **END EVENT**), the championship freezes and automatically resolves the **Top 2 Finalists**.
7. Navigate to `/final` to commence the Grand Final showdown.

---

### Fair play and leaderboard resets

- Open **Admin → Event Controls → Reset leaderboard** to archive both rounds and restore attempt allowances. Confirming cancels tests in progress. Students remain signed in, disqualifications stay in place, and the clock and frozen finalist list are unchanged. The leaderboard export contains current scores. The admin attempt log and **Export all attempts** include archived results. **Reset all** stops the event and permanently deletes all attempts, including archives.
- The site blocks recognizable phone and tablet browsers, including iPadOS using desktop mode. Browser signals cannot prove a device is a laptop or that input came from a physical keyboard. Use supervised or school-managed laptops for strict enforcement.
- Contest and practice fields accept individual keyboard actions and Backspace. Paste, drag and drop, dictation, IME composition and text expansion are unsupported in those fields. Use a keyboard layout that can type the selected passage directly.
- The qualifier and Grand Final use the same browser fullscreen and focus checks on Windows, Linux and macOS. No extra software is required. After a direct link or sign-in redirect, click **Start fullscreen test**. If fullscreen is denied before the test, no attempt is used. The playground and spectator views stay available without fullscreen.
- A scored attempt receives its own paragraph once it starts. PostgreSQL assigns a unique reference across attempts, contests, and leaderboard resets. In custom mode, the generated opening is followed by the host's source text. Public feeds do not include the passage.
- The server counts an attempt at start. Admin history and the all-attempts CSV show **Forfeited** when the browser reports an exit, and **Unfinished** while typing or if the connection drops. Only completed, qualifying scores can rank. Earlier scores remain intact. Browser focus signals can be spoofed. Restricting access to other applications requires managed devices with kiosk controls.
- The server issues one active attempt per participant. Starting another test replaces the previous one. The server checks the session, round, leaderboard version, elapsed time, edit sequence and final text. It discards the individual edit timings after scoring. A server restart cancels unfinished tests. Students should reload any tabs open during an upgrade.
- Run `npm run test:integrity` to check device filtering, timing, edit validation and leaderboard version changes.

## 7. How to Deploy

Run it as one long-lived Node process with Postgres. Don't use a serverless host: the live leaderboard hub runs inside the process.

1. `npm ci && npm run build`
2. Copy `.next/static` to `.next/standalone/.next/static` and `public/` to `.next/standalone/public`.
3. On existing databases, apply pending migrations in order, through `db/migrations/011_contest_passage_number.sql`. The upgrade preserves previous scores.
4. Run `node .next/standalone/server.js` with the variables from section 2 set. The repo uses systemd and nginx configs from `deploy/`.

---

## 🔒 Security & Rules Enforced

- **Server-Authoritative Evaluation**: WPM and accuracy are computed on the server from raw character comparisons; client-sent score values are never blindly trusted.
- **Anti-Paste**: Pasting directly into the typing area is prevented with warning feedback.
- **Anti-Copy**: Selecting and copying the competition passage is prohibited.
- **Disqualification Log**: Any participant disqualified by the host is excluded from the leaderboard immediately, with mandatory reason tracking and attempt audit preservation.
- **Service Role Isolation**: High-privilege database operations run strictly on the backend.
