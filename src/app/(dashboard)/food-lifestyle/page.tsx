import { createSupabaseServerClient } from "@/lib/supabase/server";
import { requireWorkspaceContext } from "@/lib/workspace/server";
import { FoodLifestyleView } from "@/features/preferences/food-lifestyle-view";
import type { FoodPreferenceRecord, LifestyleRecord } from "@/types/database";

export default async function FoodLifestylePage() {
  const ctx = await requireWorkspaceContext();
  const supabase = await createSupabaseServerClient();

  const [{ data: foods }, { data: lifestyles }] = await Promise.all([
    supabase
      .from("food_preferences")
      .select("*")
      .eq("workspace_id", ctx.workspace.id)
      .order("created_at", { ascending: false }),
    supabase
      .from("lifestyle_records")
      .select("*")
      .eq("workspace_id", ctx.workspace.id)
      .order("created_at", { ascending: false }),
  ]);

  return (
    <FoodLifestyleView
      profiles={ctx.profiles}
      activeProfileId={ctx.activeProfileId}
      foods={(foods ?? []) as FoodPreferenceRecord[]}
      lifestyles={(lifestyles ?? []) as LifestyleRecord[]}
    />
  );
}
