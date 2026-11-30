# Girlfriend Guide

> *Our little world, beautifully remembered.*

**Girlfriend Guide** is a production-grade shared relationship knowledge base, romantic digital scrapbook, couple journal, event/gift planner, and retrieval-grounded AI assistant built with **Next.js App Router**, **TypeScript (strict)**, **Tailwind CSS v4**, **shadcn/ui**, **Lenis**, **next-intl (Vietnamese & English)**, and **Supabase (PostgreSQL + Auth + Storage + RLS)**.

---

## Key Capabilities

- **Shared Account + Dual Personal Attribution:** One shared login protects the couple's workspace via Supabase Auth & Row Level Security (`public.is_workspace_member`), while two explicit attribution profiles (**Person A** & **Person B**) record who authored every note, memory, preference, promise, task, gift, or expense.
- **Romantic Digital Scrapbook Design System:** Warm linen surfaces (`#FFF8F5`), pressed-rose accents (`#E8A0B5` / `#C97895`), Polaroid photo frames, lined notebook paper, translucent washi tape accents, Vietnamese-ready typography (`Playfair Display`, `Be Vietnam Pro`, `Patrick Hand`), and centralized **Lenis** smooth scrolling (`prefers-reduced-motion` aware).
- **19 Complete Persistent Modules:**
  1. **Hybrid Scrapbook Dashboard** (`/dashboard`) — Live relationship duration, Love Countdown, quick note creation, monthly activity summary, and customizable widgets.
  2. **Her Profile / Personal Information** (`/profile`) — Main portrait & bio + extensible profile cards (sizing, facts, relationship notes).
  3. **Preferences & Interests** (`/preferences`) — 12 categories with mandatory verification badges (`confirmed`, `expressed`, `observation`, `unverified`).
  4. **Food & Lifestyle** (`/food-lifestyle`) — Favorite/disliked dishes, drink orders, voluntary dietary notes, and daily routines.
  5. **Important People** (`/important-people`) — Optional family & close friends directory linked to memories.
  6. **Notes System** (`/notes`) — Rich formatting, paper styles, tags, pinning, favorites, attachments, **revision history with restore**, and **server-enforced passcode-locked notes**.
  7. **Daily Journal** (`/journal`) — Timeline & Calendar views, optional non-clinical mood tags, and Polaroid photo attachments.
  8. **Photo Album & Memories** (`/albums`) — Albums, multi-file upload with progress, Grid & Masonry layouts, Lightbox, **Slideshow**, and soft-delete archive/restore.
  9. **Relationship Timeline** (`/timeline`) — Chronological vertical milestone timeline with year & category filters.
  10. **Memory Capsules** (`/memory-capsules`) — Future-dated digital time capsules gated by server-side clock validation.
  11. **Calendar & Countdown** (`/calendar`, `/events`) — Month, Week, and Agenda views with local-date-preserving recurring events.
  12. **To-Do List** (`/tasks`) — List and Kanban Board views with partner assignment.
  13. **Gift Wishlist & Gift Intelligence** (`/gifts`) — Wishlist, Gift History, and duplicate-overlap detection against recorded gifts.
  14. **Places to Visit** (`/places`) — Location wishlist with visited status and optional OpenStreetMap view when real coordinates are entered.
  15. **Promises Tracker** (`/promises`) — Gentle, non-guilt commitment tracking.
  16. **Couple Bucket List** (`/bucket-list`) — Shared goals with live completion progress bar.
  17. **Budget Manager** (`/budget`) — Fixed-decimal planned budgets vs. actual recorded expenses (`VND` default, multi-currency supported).
  18. **Mood & Care Tracker** (`/care-tracker`) — Explicitly user-authored comfort & support preferences.
  19. **Notifications, Smart Search, Statistics & AI Assistant** (`/notifications`, `/search`, `/statistics`, `/ai-assistant`, `/settings`).

---

## Quick Start (Local Development)

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Configure environment variables:**
   Copy `.env.example` to `.env.local` and fill in your Supabase project credentials:
   ```bash
   cp .env.example .env.local
   ```
   Required minimum variables for local run:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `APP_ENCRYPTION_SECRET` (any 32+ random character string)

3. **Apply the PostgreSQL schema & RLS migration:**
   Run the SQL migration [`supabase/migrations/20261127000001_initial_schema.sql`](./supabase/migrations/20261127000001_initial_schema.sql) in your Supabase SQL Editor (or via `supabase db push`).

4. **Start the development server:**
   ```bash
   npm run dev
   ```
   Open `http://localhost:3000`, create your shared account, and complete the 1-minute **Person A & Person B Onboarding**.

---

## Testing & Verification Commands

```bash
npm run typecheck        # Strict TypeScript check
npm test                 # Unit + Integration tests (Vitest)
npm run lint             # ESLint check
npm run build            # Production Next.js build
npm run test:e2e         # End-to-end browser tests (Playwright)
```

---

## Additional Documentation

- **Production Deployment Guide:** [`DEPLOYMENT.md`](./DEPLOYMENT.md)
- **Backup, Export & Recovery Guide:** [`BACKUP_AND_RECOVERY.md`](./BACKUP_AND_RECOVERY.md)
- **Project Status & Feature Matrix:** [`PROJECT_STATUS.md`](./PROJECT_STATUS.md)
