import { NextRequest, NextResponse } from "next/server";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { evaluateWorkspaceReminders } from "@/lib/notifications/dispatcher";

export async function GET(request: NextRequest) {
  const cronSecret = process.env.CRON_SECRET?.trim();
  const authHeader = request.headers.get("authorization");

  if (!cronSecret || authHeader !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: "Unauthorized cron call" }, { status: 401 });
  }

  if (!isSupabaseConfigured() || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
    return NextResponse.json(
      { error: "Supabase service role not configured" },
      { status: 503 }
    );
  }

  const admin = createSupabaseAdminClient();
  const { data: workspaces } = await admin.from("workspaces").select("id");

  let dispatched = 0;
  for (const ws of workspaces ?? []) {
    dispatched += await evaluateWorkspaceReminders(admin, ws.id as string);
  }

  return NextResponse.json({
    ok: true,
    workspacesChecked: workspaces?.length ?? 0,
    notificationsCreated: dispatched,
  });
}
