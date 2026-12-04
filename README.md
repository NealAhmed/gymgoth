# 🦇 Gym Goth

A personal AI gym coach with a goth gym aesthetic: she interviews you about your goals and your gym, plans workouts, helps log meals (text or photo), workouts and weight (lb or kg), gives honest advice when you lock a day, and writes a weekly report every Monday morning.

**Stack:** Next.js 16 (App Router, PWA) · Supabase (Postgres + Auth + Storage + pg_cron) · Vercel AI SDK 7 (Claude **and** Gemini) · Scenario (avatar images) · Tailwind + shadcn/ui · Recharts · Vitest

---

## First-time setup (Windows)

1. **WSL2 + Docker Desktop** (for the local database)
   ```powershell
   wsl --install
   ```
   Reboot, then start **Docker Desktop** once and accept its terms. Wait until it says "Engine running".

2. **Start Supabase locally**
   ```powershell
   npm run db:start
   ```
   The first run downloads images (~5 min). It prints an `API URL`, a `Publishable key` and a `Secret/service_role key`.

3. **Create `.env.local`** by copying `.env.example` and filling in:
   - Supabase URL and keys from step 2
   - `ANTHROPIC_API_KEY` from console.anthropic.com and/or `GEMINI_API_KEY` from aistudio.google.com
   - `SCENARIO_API_KEY` + `SCENARIO_API_SECRET` (app.scenario.com → Settings → API Keys)
   - `CRON_SECRET`: any long random string

4. **Run the app**
   ```powershell
   npm run dev
   ```
   Open http://localhost:3000, create an account, pick your coach's name and answer her two short interviews (goals, then gym).
   Local emails (magic links) are viewable at http://127.0.0.1:54324.

5. **(Optional) Monday cron locally**: edit the secret in `supabase/cron.sql`, then run it in Supabase Studio (http://127.0.0.1:54323 → SQL editor).
   To test without waiting for Monday, use **Reports → "Generate last week's report now"**, or:
   ```powershell
   curl.exe -H "Authorization: Bearer YOUR_CRON_SECRET" "http://localhost:3000/api/cron/weekly-report?force=1"
   ```

## Everyday commands

| Command | What it does |
|---|---|
| `npm run dev` | Dev server on :3000 |
| `npm test` | Unit tests (nutrition math, dates) |
| `npm run typecheck` / `npm run lint` | Type and lint checks |
| `npm run build` | Production build (same as Vercel) |
| `npm run db:start` / `db:stop` / `db:status` | Local Supabase |
| `npm run db:reset` | ⚠️ Wipes the local DB and re-applies migrations |
| `npm run seed:test-user` | Creates/resets the local test account (credentials go in `.env.local`). Add `-- --image portrait.png --name "…" --description "…"` to attach an avatar. Then click **🧪 Use test account** on the login page (dev only). |
| Login page → **🧪 Local testing** | Dev only: "Use main test account" (seeded, onboarded), "+ New test user" (fresh account that starts onboarding; saved in `.test-accounts.json`, gitignored), sign back into or delete saved test users. |

## How it's put together

```
app/
  (app)/            signed-in pages with bottom nav: today, day/[date], log/{meal,workout,weight}, history, reports, settings
  onboarding/       goals interview (coach name, units, weights) → gym interview
  login/            email+password or magic link
  api/meal/estimate      text/photo → AI estimate (Claude or Gemini; optional side-by-side compare)
  api/avatar/*           Scenario portraits → pick one → 6 mood faces generated in the background
  api/cron/weekly-report hourly; builds reports for users whose local time is Monday ≥ 07:00
  actions/          Server Actions: save logs, lock day (→ AI advice + mood), profile
lib/
  ai/models.ts      the ONLY place that knows about providers: getModel("claude" | "gemini", "fast" | "smart")
  ai/tasks.ts       estimateMeal, parseWorkouts, dailyAdvice, weeklyReport (Zod-typed structured output)
  ai/prompts.ts     coach persona (built from your avatar) + task prompts + safety rules
  scenario.ts       Scenario REST client (auth, jobs, polling, assets)
  nutrition.ts      BMR/TDEE targets, burn estimates, weekly stats
  data.ts           shared DB queries
supabase/migrations/  schema, Row-Level Security, locked-day triggers, storage buckets
```

**Key ideas**
- **Row-Level Security everywhere:** every table has `user_id` and an owner-only policy, so the app is multi-user safe out of the box (ready for commercial use).
- **Locked days are enforced in the database:** triggers reject edits to a locked day's meals, workouts and weight. "Unlock & edit" clears the lock; locking again (or "Re-run advice") regenerates the coach's take.
- **Meals are drafts until you confirm.** The AI proposes items; you edit or chat to correct; only confirmed meals count toward totals. Totals are computed in code, never trusted from the model.
- **Offline-tolerant:** `experimental.useOffline` keeps saves pending and retries them when signal returns.
- **Avatar images are copied into your Supabase storage**, so Scenario URL expiry doesn't matter.

## Deploying (later)
1. Create a Supabase cloud project and run `npx supabase link` then `npx supabase db push`.
2. Push to GitHub and import into Vercel; add the same env vars.
3. Run `supabase/cron.sql` in the cloud SQL editor with your Vercel URL.

## Roadmap
Smart-scale sync (Withings / Fitbit / Renpho → `weights.source`), Apple Health / Google Fit, web push for the Monday report, Stripe billing, native wrapper.
