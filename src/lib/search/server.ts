import type { SupabaseClient } from "@supabase/supabase-js";

export interface GlobalSearchResultItem {
  id: string;
  module: string;
  title: string;
  snippet: string;
  date: string | null;
  tags: string[];
  href: string;
}

export async function runGlobalWorkspaceSearch(params: {
  supabase: SupabaseClient;
  workspaceId: string;
  query: string;
  moduleFilter?: string;
  tagFilter?: string;
  dateFrom?: string;
  dateTo?: string;
}): Promise<GlobalSearchResultItem[]> {
  const q = params.query.trim();
  const mod = params.moduleFilter || "all";
  const tagQ = params.tagFilter?.trim().toLowerCase() || "";
  if (!q && !tagQ) return [];

  const safePattern = `%${q.replace(/[%_]/g, "\\$&")}%`;
  const { supabase, workspaceId } = params;
  const results: GlobalSearchResultItem[] = [];

  const shouldSearch = (m: string) => mod === "all" || mod === m;

  const queries: Promise<void>[] = [];

  if (shouldSearch("preferences")) {
    queries.push(
      (async () => {
        let req = supabase
          .from("preferences")
          .select("id, name, category, description, recorded_date, tags")
          .eq("workspace_id", workspaceId);
        if (q) {
          req = req.or(`name.ilike.${safePattern},description.ilike.${safePattern}`);
        }
        const { data } = await req.limit(20);
        for (const r of data ?? []) {
          results.push({
            id: r.id,
            module: "preferences",
            title: r.name,
            snippet: `${r.category}${r.description ? ` — ${r.description}` : ""}`,
            date: r.recorded_date,
            tags: r.tags ?? [],
            href: "/preferences",
          });
        }
      })()
    );
  }

  if (shouldSearch("food")) {
    queries.push(
      (async () => {
        let req = supabase
          .from("food_preferences")
          .select("id, name, record_type, reason, created_at, tags")
          .eq("workspace_id", workspaceId);
        if (q) {
          req = req.or(`name.ilike.${safePattern},reason.ilike.${safePattern}`);
        }
        const { data } = await req.limit(20);
        for (const r of data ?? []) {
          results.push({
            id: r.id,
            module: "food",
            title: r.name,
            snippet: `${r.record_type}${r.reason ? ` — ${r.reason}` : ""}`,
            date: r.created_at?.slice(0, 10) ?? null,
            tags: r.tags ?? [],
            href: "/food-lifestyle",
          });
        }
      })()
    );
  }

  if (shouldSearch("notes")) {
    queries.push(
      (async () => {
        let req = supabase
          .from("notes")
          .select("id, title, excerpt, category_name, created_at, tags, is_locked")
          .eq("workspace_id", workspaceId)
          .eq("is_locked", false);
        if (q) {
          req = req.or(
            `title.ilike.${safePattern},content.ilike.${safePattern},category_name.ilike.${safePattern}`
          );
        }
        const { data } = await req.limit(20);
        for (const r of data ?? []) {
          results.push({
            id: r.id,
            module: "notes",
            title: r.title,
            snippet: r.excerpt || r.category_name,
            date: r.created_at?.slice(0, 10) ?? null,
            tags: r.tags ?? [],
            href: "/notes",
          });
        }
      })()
    );
  }

  if (shouldSearch("journal")) {
    queries.push(
      (async () => {
        let req = supabase
          .from("journal_entries")
          .select("id, title, content, entry_date, tags")
          .eq("workspace_id", workspaceId);
        if (q) {
          req = req.or(`title.ilike.${safePattern},content.ilike.${safePattern}`);
        }
        const { data } = await req.limit(20);
        for (const r of data ?? []) {
          results.push({
            id: r.id,
            module: "journal",
            title: r.title,
            snippet: String(r.content ?? "").slice(0, 140),
            date: r.entry_date,
            tags: r.tags ?? [],
            href: "/journal",
          });
        }
      })()
    );
  }

  if (shouldSearch("memories")) {
    queries.push(
      (async () => {
        let req = supabase
          .from("memories")
          .select("id, title, story, memory_date, tags")
          .eq("workspace_id", workspaceId);
        if (q) {
          req = req.or(`title.ilike.${safePattern},story.ilike.${safePattern}`);
        }
        const { data } = await req.limit(20);
        for (const r of data ?? []) {
          results.push({
            id: r.id,
            module: "memories",
            title: r.title,
            snippet: String(r.story ?? "").slice(0, 140),
            date: r.memory_date,
            tags: r.tags ?? [],
            href: "/albums",
          });
        }
      })()
    );
  }

  if (shouldSearch("timeline")) {
    queries.push(
      (async () => {
        let req = supabase
          .from("milestones")
          .select("id, title, description, milestone_date, tags")
          .eq("workspace_id", workspaceId);
        if (q) {
          req = req.or(
            `title.ilike.${safePattern},description.ilike.${safePattern}`
          );
        }
        const { data } = await req.limit(20);
        for (const r of data ?? []) {
          results.push({
            id: r.id,
            module: "timeline",
            title: r.title,
            snippet: String(r.description ?? "").slice(0, 140),
            date: r.milestone_date,
            tags: r.tags ?? [],
            href: "/timeline",
          });
        }
      })()
    );
  }

  if (shouldSearch("events")) {
    queries.push(
      (async () => {
        let req = supabase
          .from("events")
          .select("id, title, description, local_date, tags")
          .eq("workspace_id", workspaceId);
        if (q) {
          req = req.or(
            `title.ilike.${safePattern},description.ilike.${safePattern}`
          );
        }
        const { data } = await req.limit(20);
        for (const r of data ?? []) {
          results.push({
            id: r.id,
            module: "events",
            title: r.title,
            snippet: r.description ?? "",
            date: r.local_date,
            tags: r.tags ?? [],
            href: "/calendar",
          });
        }
      })()
    );
  }

  if (shouldSearch("gifts")) {
    queries.push(
      (async () => {
        let req1 = supabase
          .from("gift_wishlist")
          .select("id, name, notes, created_at, tags")
          .eq("workspace_id", workspaceId);
        let req2 = supabase
          .from("gifts")
          .select("id, name, notes, given_date, tags")
          .eq("workspace_id", workspaceId);
        if (q) {
          req1 = req1.or(`name.ilike.${safePattern},notes.ilike.${safePattern}`);
          req2 = req2.or(`name.ilike.${safePattern},notes.ilike.${safePattern}`);
        }
        const [{ data: w }, { data: g }] = await Promise.all([
          req1.limit(15),
          req2.limit(15),
        ]);
        for (const r of w ?? []) {
          results.push({
            id: r.id,
            module: "gifts",
            title: `${r.name} (Wishlist)`,
            snippet: r.notes ?? "",
            date: r.created_at?.slice(0, 10) ?? null,
            tags: r.tags ?? [],
            href: "/gifts",
          });
        }
        for (const r of g ?? []) {
          results.push({
            id: r.id,
            module: "gifts",
            title: `${r.name} (Gift History)`,
            snippet: r.notes ?? "",
            date: r.given_date ?? null,
            tags: r.tags ?? [],
            href: "/gifts",
          });
        }
      })()
    );
  }

  if (shouldSearch("places")) {
    queries.push(
      (async () => {
        let req = supabase
          .from("places")
          .select("id, name, city, notes, visit_date, tags")
          .eq("workspace_id", workspaceId);
        if (q) {
          req = req.or(
            `name.ilike.${safePattern},city.ilike.${safePattern},notes.ilike.${safePattern}`
          );
        }
        const { data } = await req.limit(15);
        for (const r of data ?? []) {
          results.push({
            id: r.id,
            module: "places",
            title: r.name,
            snippet: [r.city, r.notes].filter(Boolean).join(" — "),
            date: r.visit_date ?? null,
            tags: r.tags ?? [],
            href: "/places",
          });
        }
      })()
    );
  }

  if (shouldSearch("promises")) {
    queries.push(
      (async () => {
        let req = supabase
          .from("promises")
          .select("id, title, description, due_date")
          .eq("workspace_id", workspaceId);
        if (q) {
          req = req.or(
            `title.ilike.${safePattern},description.ilike.${safePattern}`
          );
        }
        const { data } = await req.limit(15);
        for (const r of data ?? []) {
          results.push({
            id: r.id,
            module: "promises",
            title: r.title,
            snippet: r.description ?? "",
            date: r.due_date ?? null,
            tags: [],
            href: "/promises",
          });
        }
      })()
    );
  }

  if (shouldSearch("tasks")) {
    queries.push(
      (async () => {
        let req = supabase
          .from("tasks")
          .select("id, title, description, due_date, tags")
          .eq("workspace_id", workspaceId);
        if (q) {
          req = req.or(
            `title.ilike.${safePattern},description.ilike.${safePattern}`
          );
        }
        const { data } = await req.limit(15);
        for (const r of data ?? []) {
          results.push({
            id: r.id,
            module: "tasks",
            title: r.title,
            snippet: r.description ?? "",
            date: r.due_date ?? null,
            tags: r.tags ?? [],
            href: "/tasks",
          });
        }
      })()
    );
  }

  await Promise.all(queries);

  return results.filter((item) => {
    if (
      tagQ &&
      !item.tags.some((t) => t.toLowerCase().includes(tagQ))
    ) {
      return false;
    }
    if (params.dateFrom && item.date && item.date < params.dateFrom) {
      return false;
    }
    if (params.dateTo && item.date && item.date > params.dateTo) {
      return false;
    }
    return true;
  });
}
