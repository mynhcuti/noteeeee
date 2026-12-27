"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { requireWorkspaceContext } from "@/lib/workspace/server";

export async function updateHiddenWidgetsAction(
  hiddenWidgets: string[],
  order: string[],
) {
  const keys = z
    .array(
      z.enum([
        "daily",
        "countdown",
        "journal",
        "memories",
        "quick_note",
        "planning",
        "gifts_places",
        "monthly_summary",
      ]),
    )
    .max(8);
  if (!keys.safeParse(order).success || !keys.safeParse(hiddenWidgets).success)
    return { ok: false, error: "Invalid layout" };
  const ctx = await requireWorkspaceContext();
  const supabase = await createSupabaseServerClient();

  const { error } = await supabase.from("app_settings").upsert(
    {
      workspace_id: ctx.workspace.id,
      hidden_widgets: hiddenWidgets,
      dashboard_widgets: order,
    },
    { onConflict: "workspace_id" },
  );

  if (error) return { ok: false, error: error.message };
  revalidatePath("/dashboard");
  return { ok: true };
}

export async function sendHeartAction() {
  const ctx = await requireWorkspaceContext();
  const author =
    ctx.profiles.find((p) => p.id === ctx.activeProfileId) ?? ctx.profiles[0];
  if (!author) return false;
  const supabase = await createSupabaseServerClient();
  const { data: prefs, error: readError } = await supabase
    .from("notification_preferences")
    .select("in_app_enabled")
    .eq("workspace_id", ctx.workspace.id)
    .maybeSingle();
  if (readError || prefs?.in_app_enabled === false) return false;
  const { error } = await supabase.from("notifications").insert({
    workspace_id: ctx.workspace.id,
    event_type: "missing_you",
    title: (author.nickname || author.display_name) + " ♡",
    body:
      ctx.workspace.default_language === "en"
        ? "Thinking of you!"
        : "Nhớ cậu quá đi mất!",
    action_url: "/dashboard",
    idempotency_key: "hug:" + author.id + ":" + Math.floor(Date.now() / 60000),
  });
  revalidatePath("/dashboard", "layout");
  return !error;
}
