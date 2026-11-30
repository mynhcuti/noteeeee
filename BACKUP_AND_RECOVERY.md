# Backup, Export & Recovery Guide

Girlfriend Guide preserves irreplaceable personal relationship memories. Follow this guide to protect your data across two distinct layers.

---

## 1. Important Distinction: User Exports vs. Database Backups

| Capability | Purpose | What It Includes | Can Restore Full Infrastructure? |
|---|---|---|---|
| **In-App JSON / CSV Export** (`/settings` → Export) | Human-readable archival, spreadsheet analysis, personal offline copy | Structured records (preferences, journal, gifts, budgets, unlocked notes, photo paths) | **No** — excludes auth password hashes, passcode hashes, encrypted API keys, and raw binary storage blobs |
| **PostgreSQL `pg_dump` + Storage Sync** | Full disaster recovery & migration | Complete database schema, RLS policies, revisions, locked hashes, and binary images | **Yes** |

---

## 2. Routine User Exports (In-App)

1. Sign in and navigate to **Settings → Export & Backup**.
2. Click **Download Full JSON** once a month and store it in an encrypted personal folder or cloud drive.
3. Use **CSV Exports** (`Expenses`, `Gifts`, `Wishlist`, `Tasks`, `Places`, `Promises`) whenever you want spreadsheet views in Excel or Google Sheets (UTF-8 BOM is included for full Vietnamese diacritic support).

---

## 3. Infrastructure Database Backups (`pg_dump`)

Using your Supabase PostgreSQL connection string (found in **Supabase Dashboard → Connect → Session Pooler / Direct URI**):

```bash
# Backup full public schema and data
pg_dump "$SUPABASE_DB_URL" \
  --schema=public \
  --format=custom \
  --file="gf-guide-backup-$(date +%Y%m%d).dump"

# Restore into a fresh PostgreSQL / Supabase instance
pg_restore \
  --clean \
  --if-exists \
  --no-owner \
  --dbname="$TARGET_SUPABASE_DB_URL" \
  "gf-guide-backup-YYYYMMDD.dump"
```

### Media Bucket Backup (`scrapbook-media`)
Download all objects from `scrapbook-media` periodically via the Supabase CLI or Dashboard Storage browser:
```bash
npx supabase storage cp -r ss:///scrapbook-media ./local-media-backup --experimental
```

---

## 4. Credential Rotation & Account Recovery

- **Shared Account Password Reset:** Use `/reset-password` on the login screen to receive a Supabase recovery link via email.
- **Rotating AI API Keys:** Open **AI Assistant → AI Settings** and enter a new API key; the previous encrypted key is overwritten immediately.
- **Rotating `APP_ENCRYPTION_SECRET`:** Changing `APP_ENCRYPTION_SECRET` invalidates existing `gg_unlocked_notes` cookies and stored `encrypted_api_key` values (simply re-enter your AI API key in AI Settings afterward; locked-note passcodes use salted `scrypt` and remain unaffected).
