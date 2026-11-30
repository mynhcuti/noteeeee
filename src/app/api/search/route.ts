import { NextRequest, NextResponse } from "next/server";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { runGlobalWorkspaceSearch } from "@/lib/search/server";

export async function GET(request: NextRequest) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ results: [] });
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
    return NextResponse.json({ results: [] });
  }

  const sp = request.nextUrl.searchParams;
  const results = await runGlobalWorkspaceSearch({
    supabase,
    workspaceId: member.workspace_id as string,
    query: sp.get("q") ?? "",
    moduleFilter: sp.get("module") ?? "all",
    tagFilter: sp.get("tag") ?? "",
    dateFrom: sp.get("from") ?? "",
    dateTo: sp.get("to") ?? "",
  });

  return NextResponse.json({ results });
}
