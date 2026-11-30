import { NextRequest, NextResponse } from "next/server";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { createSupabaseServerClient } from "@/lib/supabase/server";

function escapeCsvCell(val: unknown): string {
  if (val === null || val === undefined) return "";
  const str = typeof val === "object" ? JSON.stringify(val) : String(val);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function toCsvDocument(rows: Record<string, unknown>[]): string {
  if (rows.length === 0) return "\uFEFFNo records\n";
  const headers = Object.keys(rows[0]);
  const lines = [
    headers.join(","),
    ...rows.map((r) => headers.map((h) => escapeCsvCell(r[h])).join(",")),
  ];
  // Include UTF-8 BOM so Vietnamese diacritics render cleanly in Excel
  return `\uFEFF${lines.join("\n")}`;
}

export async function GET(request: NextRequest) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: "Unconfigured" }, { status: 503 });
  }

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { data: member } = await supabase
    .from("workspace_members")
    .select("workspace_id")
    .eq("user_id", user.id)
    .limit(1)
    .maybeSingle();

  if (!member?.workspace_id) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const wsId = member.workspace_id as string;
  const format = request.nextUrl.searchParams.get("format") || "json";
  const dataset = request.nextUrl.searchParams.get("dataset") || "all";

  if (format === "csv") {
    const allowedCsvTables: Record<string, string> = {
      expenses: "expenses",
      gifts: "gifts",
      wishlist: "gift_wishlist",
      tasks: "tasks",
      places: "places",
      promises: "promises",
      preferences: "preferences",
    };
    const tableName = allowedCsvTables[dataset] || "expenses";
    const { data } = await supabase
      .from(tableName)
      .select("*")
      .eq("workspace_id", wsId);

    const csv = toCsvDocument((data ?? []) as Record<string, unknown>[]);
    return new NextResponse(csv, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="2-bon-minh-${tableName}-${new Date()
          .toISOString()
          .slice(0, 10)}.csv"`,
      },
    });
  }

  // Structured JSON export (user data export, omitting passcode hashes & encrypted API keys)
  const [
    { data: workspace },
    { data: profiles },
    { data: personalInfo },
    { data: preferences },
    { data: food },
    { data: lifestyle },
    { data: people },
    { data: notes },
    { data: journals },
    { data: albums },
    { data: photos },
    { data: milestones },
    { data: memories },
    { data: events },
    { data: tasks },
    { data: wishlist },
    { data: gifts },
    { data: places },
    { data: promises },
    { data: bucketList },
    { data: budgets },
    { data: expenses },
    { data: careEntries },
  ] = await Promise.all([
    supabase
      .from("workspaces")
      .select("id, name, tagline, relationship_start_date, default_currency, default_language, timezone, created_at")
      .eq("id", wsId)
      .single(),
    supabase.from("relationship_profiles").select("*").eq("workspace_id", wsId),
    supabase.from("personal_information").select("*").eq("workspace_id", wsId),
    supabase.from("preferences").select("*").eq("workspace_id", wsId),
    supabase.from("food_preferences").select("*").eq("workspace_id", wsId),
    supabase.from("lifestyle_records").select("*").eq("workspace_id", wsId),
    supabase.from("important_people").select("*").eq("workspace_id", wsId),
    supabase
      .from("notes")
      .select("id, title, content, category_name, tags, is_pinned, is_favorite, is_locked, created_at, updated_at")
      .eq("workspace_id", wsId)
      .eq("is_locked", false),
    supabase.from("journal_entries").select("*").eq("workspace_id", wsId),
    supabase.from("photo_albums").select("*").eq("workspace_id", wsId),
    supabase.from("photos").select("*").eq("workspace_id", wsId),
    supabase.from("milestones").select("*").eq("workspace_id", wsId),
    supabase.from("memories").select("*").eq("workspace_id", wsId),
    supabase.from("events").select("*").eq("workspace_id", wsId),
    supabase.from("tasks").select("*").eq("workspace_id", wsId),
    supabase.from("gift_wishlist").select("*").eq("workspace_id", wsId),
    supabase.from("gifts").select("*").eq("workspace_id", wsId),
    supabase.from("places").select("*").eq("workspace_id", wsId),
    supabase.from("promises").select("*").eq("workspace_id", wsId),
    supabase.from("bucket_list_items").select("*").eq("workspace_id", wsId),
    supabase.from("budgets").select("*").eq("workspace_id", wsId),
    supabase.from("expenses").select("*").eq("workspace_id", wsId),
    supabase.from("care_entries").select("*").eq("workspace_id", wsId),
  ]);

  const payload = {
    exportMetadata: {
      exportType: "user_structured_json_export",
      note: "This file is an application-level user data export, NOT a full PostgreSQL physical/PITR infrastructure backup.",
      exportedAt: new Date().toISOString(),
      dataset,
    },
    workspace,
    relationshipProfiles: profiles ?? [],
    data: {
      personalInformation: personalInfo ?? [],
      preferences: preferences ?? [],
      foodPreferences: food ?? [],
      lifestyleRecords: lifestyle ?? [],
      importantPeople: people ?? [],
      unlockedNotes: notes ?? [],
      journalEntries: journals ?? [],
      photoAlbums: albums ?? [],
      photos: photos ?? [],
      milestones: milestones ?? [],
      memories: memories ?? [],
      events: events ?? [],
      tasks: tasks ?? [],
      giftWishlist: wishlist ?? [],
      giftHistory: gifts ?? [],
      places: places ?? [],
      promises: promises ?? [],
      bucketList: bucketList ?? [],
      budgets: budgets ?? [],
      expenses: expenses ?? [],
      careEntries: careEntries ?? [],
    },
  };

  return new NextResponse(JSON.stringify(payload, null, 2), {
    status: 200,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="2-bon-minh-export-${new Date()
        .toISOString()
        .slice(0, 10)}.json"`,
    },
  });
}
