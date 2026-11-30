import type { SupabaseClient } from "@supabase/supabase-js";
import type { AICitation } from "@/types/database";
import { normalizeSearchText } from "@/lib/utils/format";

export interface GroundedKnowledgePack {
  formattedContext: string;
  citations: AICitation[];
}

/**
 * Retrieves authorized records from the couple's workspace to ground AI answers.
 * Strictly excludes passcode-locked notes (`is_locked = false`) and respects settings.
 */
export async function retrieveGroundedWorkspaceContext(params: {
  supabase: SupabaseClient;
  workspaceId: string;
  query: string;
  maxItems: number;
  includeJournal: boolean;
}): Promise<GroundedKnowledgePack> {
  const { supabase, workspaceId, query, maxItems, includeJournal } = params;
  const queryNorm = normalizeSearchText(query);
  const queryTokens = queryNorm
    .split(" ")
    .filter((tok) => tok.length >= 2)
    .slice(0, 8);

  const [
    { data: bioRows },
    { data: prefRows },
    { data: foodRows },
    { data: lifeRows },
    { data: noteRows },
    { data: giftRows },
    { data: wishRows },
    { data: eventRows },
    { data: placeRows },
    { data: promiseRows },
    { data: taskRows },
    { data: milestoneRows },
    { data: memoryRows },
    { data: careRows },
    journalRes,
  ] = await Promise.all([
    supabase
      .from("personal_information")
      .select("id, entry_type, full_name, nickname, date_of_birth, occupation, title, value, description")
      .eq("workspace_id", workspaceId)
      .limit(25),
    supabase
      .from("preferences")
      .select("id, name, category, description, confirmation_status, source_note, rating")
      .eq("workspace_id", workspaceId)
      .limit(50),
    supabase
      .from("food_preferences")
      .select("id, name, record_type, sentiment, reason, confirmation_status, location_or_brand")
      .eq("workspace_id", workspaceId)
      .limit(50),
    supabase
      .from("lifestyle_records")
      .select("id, title, record_type, time_of_day, description")
      .eq("workspace_id", workspaceId)
      .limit(25),
    supabase
      .from("notes")
      .select("id, title, content, category_name, tags")
      .eq("workspace_id", workspaceId)
      .eq("is_locked", false) // NEVER expose locked notes to AI prompts
      .limit(35),
    supabase
      .from("gifts")
      .select("id, name, occasion, given_date, actual_price, currency, status, notes")
      .eq("workspace_id", workspaceId)
      .limit(35),
    supabase
      .from("gift_wishlist")
      .select("id, name, occasion, estimated_price, currency, priority, status, notes")
      .eq("workspace_id", workspaceId)
      .limit(35),
    supabase
      .from("events")
      .select("id, title, category, local_date, recurrence_rule, location, description")
      .eq("workspace_id", workspaceId)
      .limit(35),
    supabase
      .from("places")
      .select("id, name, city, country, category, visit_status, visit_date, notes")
      .eq("workspace_id", workspaceId)
      .limit(35),
    supabase
      .from("promises")
      .select("id, title, description, status, due_date, completed_date")
      .eq("workspace_id", workspaceId)
      .limit(35),
    supabase
      .from("tasks")
      .select("id, title, status, priority, due_date")
      .eq("workspace_id", workspaceId)
      .limit(30),
    supabase
      .from("milestones")
      .select("id, title, milestone_date, category, description, location")
      .eq("workspace_id", workspaceId)
      .order("milestone_date", { ascending: true })
      .limit(35),
    supabase
      .from("memories")
      .select("id, title, memory_date, story, location")
      .eq("workspace_id", workspaceId)
      .order("memory_date", { ascending: false })
      .limit(30),
    supabase
      .from("care_entries")
      .select("id, entry_type, title, details")
      .eq("workspace_id", workspaceId)
      .limit(25),
    includeJournal
      ? supabase
          .from("journal_entries")
          .select("id, entry_date, title, content, mood")
          .eq("workspace_id", workspaceId)
          .order("entry_date", { ascending: false })
          .limit(25)
      : Promise.resolve({ data: [] }),
  ]);

  interface ScoredRecord {
    score: number;
    textLine: string;
    citation: AICitation;
  }

  const candidates: ScoredRecord[] = [];

  const scoreText = (haystack: string, baseBoost = 1) => {
    if (queryTokens.length === 0) return baseBoost;
    const norm = normalizeSearchText(haystack);
    let hits = 0;
    for (const tok of queryTokens) {
      if (norm.includes(tok)) hits += 3;
    }
    return baseBoost + hits;
  };

  for (const r of bioRows ?? []) {
    const line = `[Her Profile] ${r.title}: ${r.full_name ?? ""} ${r.nickname ? `(${r.nickname})` : ""} ${r.value ?? ""} ${r.description ?? ""} ${r.date_of_birth ? `DOB: ${r.date_of_birth}` : ""}`.trim();
    candidates.push({
      score: scoreText(line, 2),
      textLine: line,
      citation: { module: "Her Profile", id: r.id, title: r.title, url: "/profile" },
    });
  }

  for (const r of prefRows ?? []) {
    const line = `[Preferences & Interests | Category: ${r.category} | Status: ${r.confirmation_status}] ${r.name}${r.rating ? ` (${r.rating}/5)` : ""}${r.description ? ` — ${r.description}` : ""}${r.source_note ? ` (Source: ${r.source_note})` : ""}`;
    candidates.push({
      score: scoreText(line, 2),
      textLine: line,
      citation: {
        module: "Preferences & Interests",
        id: r.id,
        title: r.name,
        status: r.confirmation_status,
        url: "/preferences",
      },
    });
  }

  for (const r of foodRows ?? []) {
    const line = `[Food & Lifestyle | Type: ${r.record_type} | Sentiment: ${r.sentiment} | Status: ${r.confirmation_status}] ${r.name}${r.location_or_brand ? ` @ ${r.location_or_brand}` : ""}${r.reason ? ` — Reason: ${r.reason}` : ""}`;
    candidates.push({
      score: scoreText(line, 2),
      textLine: line,
      citation: {
        module: "Food & Lifestyle",
        id: r.id,
        title: r.name,
        status: r.confirmation_status,
        url: "/food-lifestyle",
      },
    });
  }

  for (const r of lifeRows ?? []) {
    const line = `[Lifestyle Routine | ${r.record_type}] ${r.title}: ${r.description}`;
    candidates.push({
      score: scoreText(line, 1),
      textLine: line,
      citation: {
        module: "Food & Lifestyle",
        id: r.id,
        title: r.title,
        url: "/food-lifestyle",
      },
    });
  }

  for (const r of noteRows ?? []) {
    const line = `[Notes | Category: ${r.category_name}] ${r.title}: ${String(r.content).slice(0, 350)}`;
    candidates.push({
      score: scoreText(line, 1),
      textLine: line,
      citation: { module: "Notes", id: r.id, title: r.title, url: "/notes" },
    });
  }

  for (const r of giftRows ?? []) {
    const line = `[Gift History | Status: ${r.status}] ${r.name}${r.occasion ? ` (Occasion: ${r.occasion})` : ""}${r.given_date ? ` on ${r.given_date}` : ""}${r.actual_price ? ` — ${r.actual_price} ${r.currency}` : ""}`;
    candidates.push({
      score: scoreText(line, 1.5),
      textLine: line,
      citation: { module: "Gift History", id: r.id, title: r.name, url: "/gifts" },
    });
  }

  for (const r of wishRows ?? []) {
    const line = `[Gift Wishlist | Status: ${r.status} | Priority: ${r.priority}] ${r.name}${r.occasion ? ` (${r.occasion})` : ""}${r.estimated_price ? ` ~${r.estimated_price} ${r.currency}` : ""}`;
    candidates.push({
      score: scoreText(line, 1.5),
      textLine: line,
      citation: { module: "Gift Wishlist", id: r.id, title: r.name, url: "/gifts" },
    });
  }

  for (const r of eventRows ?? []) {
    const line = `[Calendar Event | ${r.category} | Recurrence: ${r.recurrence_rule}] ${r.title} on ${r.local_date}${r.location ? ` at ${r.location}` : ""}`;
    candidates.push({
      score: scoreText(line, 1.5),
      textLine: line,
      citation: { module: "Calendar", id: r.id, title: r.title, url: "/calendar" },
    });
  }

  for (const r of placeRows ?? []) {
    const line = `[Places to Visit | Status: ${r.visit_status}] ${r.name}${r.city ? `, ${r.city}` : ""}${r.notes ? ` — ${r.notes}` : ""}`;
    candidates.push({
      score: scoreText(line, 1),
      textLine: line,
      citation: { module: "Places to Visit", id: r.id, title: r.name, url: "/places" },
    });
  }

  for (const r of promiseRows ?? []) {
    const line = `[Promises | Status: ${r.status}] ${r.title}${r.due_date ? ` (Target: ${r.due_date})` : ""}${r.description ? ` — ${r.description}` : ""}`;
    candidates.push({
      score: scoreText(line, 1.5),
      textLine: line,
      citation: { module: "Promises", id: r.id, title: r.title, url: "/promises" },
    });
  }

  for (const r of taskRows ?? []) {
    const line = `[Tasks | Status: ${r.status}] ${r.title}${r.due_date ? ` (Due: ${r.due_date})` : ""}`;
    candidates.push({
      score: scoreText(line, 1),
      textLine: line,
      citation: { module: "Tasks", id: r.id, title: r.title, url: "/tasks" },
    });
  }

  for (const r of milestoneRows ?? []) {
    const line = `[Timeline Milestone | ${r.milestone_date}] ${r.title} (${r.category}): ${r.description ?? ""}`;
    candidates.push({
      score: scoreText(line, 1.5),
      textLine: line,
      citation: {
        module: "Relationship Timeline",
        id: r.id,
        title: r.title,
        url: "/timeline",
      },
    });
  }

  for (const r of memoryRows ?? []) {
    const line = `[Memory | ${r.memory_date}] ${r.title}: ${String(r.story ?? "").slice(0, 300)}`;
    candidates.push({
      score: scoreText(line, 1.5),
      textLine: line,
      citation: { module: "Memories", id: r.id, title: r.title, url: "/albums" },
    });
  }

  for (const r of careRows ?? []) {
    const line = `[Care Tracker | ${r.entry_type}] ${r.title}: ${r.details ?? ""}`;
    candidates.push({
      score: scoreText(line, 1),
      textLine: line,
      citation: {
        module: "Care Tracker",
        id: r.id,
        title: r.title,
        url: "/care-tracker",
      },
    });
  }

  for (const r of journalRes.data ?? []) {
    const line = `[Daily Journal | ${r.entry_date}] ${r.title}: ${String(r.content).slice(0, 300)}`;
    candidates.push({
      score: scoreText(line, 1),
      textLine: line,
      citation: {
        module: "Daily Journal",
        id: r.id,
        title: r.title,
        url: "/journal",
      },
    });
  }

  const sorted = candidates
    .sort((a, b) => b.score - a.score)
    .slice(0, maxItems);

  const matchedCitations = sorted
    .filter((item) => item.score >= 3)
    .slice(0, 6)
    .map((item) => item.citation);

  const formattedContext =
    sorted.length === 0
      ? "DATABASE IS CURRENTLY EMPTY: No records have been saved in this workspace yet."
      : sorted.map((s, i) => `${i + 1}. ${s.textLine}`).join("\n");

  return {
    formattedContext,
    citations: matchedCitations,
  };
}

export function buildGroundedSystemPrompt(
  formattedContext: string,
  todayIso: string
): string {
  return `You are 2 bọn mình AI, a warm, trustworthy relationship memory and knowledge assistant.
Today's date is ${todayIso}.

STRICT DATA INTEGRITY & GROUNDING RULES (MANDATORY):
1. Answer personal questions ONLY using the AUTHORIZED WORKSPACE RECORDS provided below.
2. NEVER invent, guess, or fabricate personal preferences, favorite drinks/foods, dates, gifts, memories, or promises.
3. Explicitly distinguish confirmation statuses when present:
   - "confirmed" = confirmed fact
   - "expressed" = personally expressed by her
   - "observation" = partner's observation (not yet confirmed)
   - "unverified" = unverified note
4. Mention the source section (e.g., "According to Preferences & Interests..." or "Theo mục Ẩm thực & Lối sống...") where practical.
5. If the requested personal fact is NOT present in the records below, state clearly and warmly that no confirmed record is saved yet.
6. Reply in the same language the user used (Vietnamese or English).
7. If the user explicitly asks to create a note, event, task, or gift wishlist item, propose it in "proposed_action" (it will NOT be saved until the user confirms). Otherwise set "proposed_action" to null.

Respond strictly as a JSON object matching this schema:
{
  "answer": "Your grounded markdown response here",
  "proposed_action": null | {
    "type": "create_note" | "create_event" | "create_task" | "create_wishlist_item",
    "summary": "Short human-readable description of what will be created",
    "payload": {
      "title": "string (or 'name' for wishlist)",
      "content": "string (optional)",
      "date": "YYYY-MM-DD (optional)",
      "estimatedPrice": 0
    }
  }
}

=== AUTHORIZED WORKSPACE RECORDS ===
${formattedContext}
====================================`;
}
