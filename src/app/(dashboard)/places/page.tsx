import { createSupabaseServerClient } from "@/lib/supabase/server";
import { requireWorkspaceContext } from "@/lib/workspace/server";
import { PlacesView } from "@/features/planning/places-view";
import type { PlaceRecord } from "@/types/database";

export default async function PlacesPage() {
  const ctx = await requireWorkspaceContext();
  const supabase = await createSupabaseServerClient();

  const { data } = await supabase
    .from("places")
    .select("*")
    .eq("workspace_id", ctx.workspace.id)
    .order("created_at", { ascending: false });

  return (
    <PlacesView
      profiles={ctx.profiles}
      activeProfileId={ctx.activeProfileId}
      defaultCurrency={ctx.workspace.default_currency}
      places={(data ?? []) as PlaceRecord[]}
    />
  );
}
