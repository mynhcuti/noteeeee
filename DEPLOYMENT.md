# 2 bọn mình — Production deployment

## Cloudflare Workers Builds

Every push to [`mynhcuti/noteeeee` on `main`](https://github.com/mynhcuti/noteeeee/tree/main)
triggers the production build for Worker `noteeeee`. Cloudflare Pages forwards
[www.mimicucu.qd.je](https://www.mimicucu.qd.je) to that Worker.

In **Workers & Pages → noteeeee → Settings → Builds**, use the following production settings.

| Setting | Value |
| --- | --- |
| Production branch | `main` |
| Root directory | `/` |
| Include paths | `*` |
| Build command | `npm run build:cloudflare` |
| Deploy command | `npx wrangler deploy --keep-vars` |

Set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` in the build
environment to match the Worker's public Supabase settings. Keep private keys
in Worker secrets. The build script creates the OpenNext bundle and removes
local dotenv values from its generated environment module.

To verify a release, match the GitHub commit with the latest successful build
and active deployment in Cloudflare. Open `/dashboard` in a signed-out browser
and check that it redirects to `/login`. If a build fails, check the first
error in its log before retrying. Use **Deployments** to roll back a bad release.

## Production browser tests

After the Cloudflare check succeeds on the current `main` commit, GitHub Actions
runs [production-smoke.yml](.github/workflows/production-smoke.yml). Use **Run workflow**
on `main` to repeat the checks. Run `npm run verify:production` after pushing to
wait for deployment and the browser tests.

The `production-smoke` GitHub environment is restricted to `main`. It stores
the test login, expected user and workspace IDs, Supabase URL and publishable
key. Never add a service role key or personal credentials. Browser traces and
recordings are disabled for the signed-in test.

The test account owns a separate workspace in the production Supabase project.
The test checks the authenticated user, admin-set metadata, sole membership,
workspace ownership and notification preferences before writing. Keep AI and all
delivery channels disabled. Run only one signed-in suite at a time, including
manual runs, because it temporarily changes settings in the test workspace.

The live check verifies sign-in, profile switching, search, notes CRUD with
reloads and revisions, journal, tasks and logout. To keep the repeated page
loads within Worker CPU limits, Actions then builds the same commit and starts
Next.js on a private loopback port with a fresh application secret. This second
pass uses the same isolated Supabase account and visits all 24 signed-in pages. It checks creation, edits, deletion
and reloads, plus note revisions and locking, capsule visibility, photo storage,
calendar entries, search, statistics, exports, reminders, dashboard layout,
profiles and mobile shortcuts. For care entries, gifts, wishlist items, expenses,
albums and memories, the UI has no edit control. The suite updates its own row
with the signed-in client's permissions and verifies the result in the browser.
It also uses this client to delete entries without a delete control and seed a
notification without sending it. Sealed letters stay sealed until their due date.

Each run uses a unique Smoke UUID, removes its test data and restores settings
in cleanup blocks. If a job stops before cleanup, inspect the isolated workspace
for that run's exact records and files. Never truncate shared tables.

## Alternative hosting setup

This guide walks through deploying **Girlfriend Guide** from scratch to production using **Supabase** and **Vercel** (or any Node.js/Next.js host), including realistic free-tier limits and cost disclosures.

---

## 1. Free-Tier Limits & Cost Transparency

Do **not** assume third-party cloud free tiers are unlimited forever:

| Service | Free Tier Included | Important Restrictions & Potential Costs |
|---|---|---|
| **Supabase (Free Plan)** | 500 MB PostgreSQL database, 1 GB Storage, 50,000 MAUs | Free projects **pause after 7 days of inactivity** unless kept active or upgraded to Pro (\$25/mo).Point-in-Time Recovery (PITR) requires Pro. |
| **Vercel (Hobby Plan)** | Hosting, SSL, global CDN, 1 daily Cron job | **Non-commercial personal use only** on Hobby; Cron jobs on Hobby can run at most **once per day** (`0 2 * * *` in `vercel.json`). Commercial usage requires Pro (\$20/mo). |
| **Resend (Email)** | 3,000 emails/month (100/day) | Sending to arbitrary recipients requires verifying your own custom domain; without a custom domain, Resend only sends to your own verified developer email. |
| **AI Providers (Gemini / OpenAI)** | Gemini API offers a rate-limited free tier in supported regions; OpenAI API is pay-as-you-go | API token usage beyond free quotas incurs per-token billing. AI is completely optional and can be toggled off in Settings. |
| **Web Push (VAPID)** | Standard browser W3C Push API | Free — requires HTTPS in production (`localhost` works in development). |

---

## 2. Step-by-Step Deployment Procedure

### Step 1 — Install Dependencies Locally
```bash
npm install
```

### Step 2 — Create a Supabase Project
1. Sign in at [https://supabase.com](https://supabase.com) and create a new project (choose a region close to you, e.g., Singapore `ap-southeast-1` for Vietnam).
2. Save your database password securely in a password manager.

### Step 3 — Apply Database Migrations, RLS & Storage Policies
1. In the Supabase Dashboard, open **SQL Editor** → **New Query**.
2. Paste the entire contents of [`supabase/migrations/20261127000001_initial_schema.sql`](./supabase/migrations/20261127000001_initial_schema.sql) and click **Run** (or use `npx supabase link` + `npx supabase db push`).
3. Verify in **Table Editor** that RLS is **Enabled** on all tables (`workspaces`, `notes`, `preferences`, `photos`, etc.).
4. Verify in **Storage** that the private bucket `scrapbook-media` exists with 4 workspace-member RLS policies.

### Step 4 — Configure Supabase Authentication
1. Go to **Authentication** → **URL Configuration**:
   - Set **Site URL** to your production domain (e.g., `https://our-scrapbook.vercel.app`).
   - Add **Redirect URLs**:
     - `https://our-scrapbook.vercel.app/auth/callback`
     - `https://our-scrapbook.vercel.app/reset-password`
     - `http://localhost:3000/auth/callback`
2. *(Recommended Security Step)* Once you have created your **one shared couple account** and completed `/onboarding`, go to **Authentication → Providers → Email** and toggle **"Allow new users to sign up" OFF** so nobody else can register accounts on your private instance. (Even if left on, `is_workspace_member` RLS blocks any other user from reading your workspace.)

### Step 5 — Configure Email Notifications (Optional)
1. Create an API key at [https://resend.com](https://resend.com).
2. Verify your domain (or use `onboarding@resend.dev` to send to your own Resend account email).
3. Set `EMAIL_PROVIDER=resend`, `EMAIL_API_KEY`, and `EMAIL_FROM`.

### Step 6 — Configure Web Push VAPID Keys (Optional)
Generate a VAPID keypair locally:
```bash
npx web-push generate-vapid-keys
```
Copy the output into:
- `NEXT_PUBLIC_VAPID_PUBLIC_KEY`
- `VAPID_PRIVATE_KEY`
- `VAPID_SUBJECT=mailto:your-email@example.com`

### Step 7 — Configure AI Provider (Optional)
Either set `GEMINI_API_KEY` / `OPENAI_API_KEY` in server environment variables, **or** configure the API key directly inside the app under **AI Assistant → AI Settings** (encrypted server-side with `APP_ENCRYPTION_SECRET`).

### Step 8 — Prepare Environment Variables
Configure these variables in Vercel (**Project Settings → Environment Variables**):
```env
NEXT_PUBLIC_APP_URL=https://your-production-domain.vercel.app
NEXT_PUBLIC_SUPABASE_URL=https://xxxx.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJ...
SUPABASE_SERVICE_ROLE_KEY=eyJ...
APP_ENCRYPTION_SECRET=generate-a-long-random-32-byte-hex-string
CRON_SECRET=generate-another-random-secret-for-vercel-cron
```
*(Add optional `GEMINI_API_KEY`, `EMAIL_API_KEY`, `EMAIL_FROM`, and `VAPID_*` keys if using those features.)*

### Step 9 — Verify Production Build Locally
```bash
npm run typecheck
npm test
npm run lint
npm run build
```

### Step 10 — Deploy Frontend to Vercel & Configure Domain
1. Push your repository to GitHub/GitLab.
2. Import the repository into [Vercel](https://vercel.com), add the environment variables from Step 8, and click **Deploy**.
3. Attach your custom domain under **Project Settings → Domains**, then update `NEXT_PUBLIC_APP_URL` and Supabase Redirect URLs to match.
4. Vercel automatically schedules `/api/cron/reminders` daily at `02:00 UTC` via `vercel.json` using your `CRON_SECRET` header.

### Step 11 — Post-Deployment Verification Checklist
1. Open `/login`, register your shared account, and complete `/onboarding` (Person A & Person B).
2. Create a Preference, Note (test Pin + Lock), Journal Entry, Photo Upload, Event, and Gift Wishlist item; refresh the browser to confirm database persistence.
3. Open `/notifications` and click **Check Reminders** to test notification dispatch and delivery logs.
4. Open `/settings` → **Export & Backup** and download a JSON export.

---

## 3. Troubleshooting

- **Redirecting back to `/login` with Setup Banner:** Check that both `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` are set without trailing spaces and redeploy.
- **Image upload returns 500:** Ensure `20261127000001_initial_schema.sql` ran completely so the `scrapbook-media` bucket and `storage.objects` policies exist.
- **Locked notes re-lock after 2 hours:** Expected security behavior (`gg_unlocked_notes` HTTP-only cookie expires after 2 hours).
- **Email status shows `skipped_unconfigured`:** Add `EMAIL_API_KEY` and `EMAIL_FROM` in server environment variables.
