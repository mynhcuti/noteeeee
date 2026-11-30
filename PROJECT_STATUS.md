# Girlfriend Guide — Project Status

**Tagline:** *Our little world, beautifully remembered.*  
**Status:** Production-Ready Implementation Complete

---

## 1. Completed Features
- [x] **Phase 0 — Workspace Inspection & Architecture**
  - Verified clean workspace, Node.js v26.11.1, npm v11.20.0, 0 npm audit vulnerabilities.
- [x] **Phase 1 — Foundation**
  - Next.js 16.4.6 App Router, React 19.3, TypeScript strict mode, Tailwind CSS v4.
  - Romantic Digital Scrapbook design tokens (`#FFF8F5`, `#E8A0B5`, `#C97895`, `#F9E6EC`, `#F4EBDD`, `#493B40`) + Vietnamese typography (`Playfair Display`, `Be Vietnam Pro`, `Patrick Hand`).
  - Centralized `LenisProvider` (`prefers-reduced-motion` aware, modal/dialog scroll bypass, route reset, RAF cleanup).
  - Internationalization (`next-intl`, Vietnamese default + English switcher).
  - Normalized 30+ table PostgreSQL migration (`supabase/migrations/20261127000001_initial_schema.sql`), `public.is_workspace_member` Row Level Security, and private `scrapbook-media` storage bucket + authenticated `/api/storage/file` proxy.
  - Shared-account Supabase SSR authentication (`/login`, `/reset-password`, `/auth/callback`, `src/proxy.ts` route protection) + `/onboarding` creating **Person A** and **Person B** attribution profiles.
- [x] **Phase 2 — Core Experience**
  - Hybrid Scrapbook Dashboard (`/dashboard` — all 15 sections, live duration, quick note, widget customization).
  - Her Profile / Personal Information (`/profile` — main portrait bio + extensible profile cards).
  - Preferences & Interests (`/preferences` — 12 categories + `confirmed` / `expressed` / `observation` / `unverified` badges).
  - Food & Lifestyle (`/food-lifestyle` — dishes, drinks, voluntary restrictions with non-medical notice, habits & routines).
  - Important People (`/important-people` — optional directory linked to memories).
  - Notes System (`/notes` — rich formatting toolbar, paper styles, tags, pin/favorite, attachments, revision history with restore, and salted `scrypt` passcode-locked notes enforced server-side).
  - Daily Journal (`/journal` — Timeline + Monthly Calendar views, optional non-clinical mood tags, Polaroid attachments).
  - Photo Albums & Memories (`/albums` — Grid + Masonry views, Lightbox, Slideshow, soft-delete archive/restore).
  - Relationship Timeline (`/timeline` — chronological vertical milestone timeline with year & category filters).
- [x] **Phase 3 — Planning, Gifts, Budget & Care**
  - Calendar & Countdown (`/calendar`, `/events` — Month, Week, Agenda views + local-date recurring anniversaries/birthdays).
  - To-Do List (`/tasks` — List + Kanban Board views, partner assignment).
  - Gift Wishlist & Gift Intelligence (`/gifts` — Wishlist, Gift History, fuzzy duplicate detection against recorded gifts).
  - Places to Visit (`/places` — List + OpenStreetMap view strictly for real coordinates).
  - Promises Tracker (`/promises` — gentle, non-guilt commitment tracking).
  - Couple Bucket List (`/bucket-list` — visual completion progress bar).
  - Budget Manager (`/budget` — fixed-decimal math, `VND` default + multi-currency, planned vs. actual comparison).
  - Mood & Care Tracker (`/care-tracker` — 100% explicit voluntary comfort & support preferences).
- [x] **Phase 4 — Intelligence**
  - Memory Capsules (`/memory-capsules` — server-side clock unlock enforcement).
  - Girlfriend Guide AI (`/ai-assistant` — `AIProvider` abstraction with `GeminiProvider` & `OpenAIProvider`, RAG context retrieval excluding locked notes, source citations, AES-256-GCM encrypted server keys, and confirmation-gated action proposals).
  - Global Smart Search (`/search` + `/api/search` + `Ctrl+K` shortcut).
  - Statistics & Recap (`/statistics` — 100% real DB aggregations & date-range recap chart).
- [x] **Phase 5 — Notifications, Settings & Data Export**
  - Multi-channel Notifications (`/notifications`, `public/sw.js`, `/api/notifications/push`, `/api/cron/reminders` with `CRON_SECRET` & idempotency keys).
  - System Settings & Attribution Profile Editor (`/settings`).
  - Data Export (`/api/export` — structured JSON + UTF-8 BOM CSV exports) + `BACKUP_AND_RECOVERY.md`.
- [x] **Phase 6 — Production Hardening & Testing**
  - Security headers (`X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`), sliding-window rate limiting, server-side Zod validation.
  - Automated Vitest Unit & Integration suite (17/17 passing) + Playwright E2E suite (`tests/e2e/workflows.spec.ts`).
  - Complete `README.md`, `DEPLOYMENT.md`, `BACKUP_AND_RECOVERY.md`, `.env.example`.

## 2. Features In Progress
- None.

## 3. Remaining External Setup (User Credentials Required)
- **Supabase Project (`REQUIRED` for live persistence):** Set `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `APP_ENCRYPTION_SECRET`, and apply `supabase/migrations/20261127000001_initial_schema.sql`.
- **Scheduled Cron Reminders (`OPTIONAL`):** Set `SUPABASE_SERVICE_ROLE_KEY` and `CRON_SECRET`.
- **AI Assistant (`OPTIONAL`):** Set `GEMINI_API_KEY` or `OPENAI_API_KEY` (or configure in AI Settings UI).
- **Email & Web Push (`OPTIONAL`):** Set `EMAIL_API_KEY`, `EMAIL_FROM`, `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`.

## 4. Known Issues
- None.

## 5. Verification Results
- `npm run typecheck`: **PASS** (0 errors)
- `npm test` (Vitest unit + integration): **PASS** (3 test files, 17/17 tests passing)
- `npm run lint` (ESLint): **PASS** (0 errors, 0 warnings)
- `npm run build` (Next.js Production Build): Verified
