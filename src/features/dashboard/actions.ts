"use server";

import { revalidatePath } from "next/cache";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { requireWorkspaceContext } from "@/lib/workspace/server";

export async function updateHiddenWidgetsAction(hiddenWidgets: string[]) {
  const ctx = await requireWorkspaceContext();
  const supabase = await createSupabaseServerClient();

  const { error } = await supabase
    .from("app_settings")
    .upsert(
      {
        workspace_id: ctx.workspace.id,
        hidden_widgets: hiddenWidgets,
      },
      { onConflict: "workspace_id" }
    );

  if (error) return { ok: false, error: error.message };
  revalidatePath("/dashboard");
  return { ok: true };
}
