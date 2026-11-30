import { createSupabaseServerClient } from "@/lib/supabase/server";
import { requireWorkspaceContext } from "@/lib/workspace/server";
import { BucketListView } from "@/features/planning/bucket-list-view";
import type { BucketListItemRecord } from "@/types/database";

export default async function BucketListPage() {
  const ctx = await requireWorkspaceContext();
  const supabase = await createSupabaseServerClient();

  const { data } = await supabase
    .from("bucket_list_items")
    .select("*")
    .eq("workspace_id", ctx.workspace.id)
    .order("is_completed", { ascending: true })
    .order("created_at", { ascending: false });

  return (
    <BucketListView
      profiles={ctx.profiles}
      activeProfileId={ctx.activeProfileId}
      items={(data ?? []) as BucketListItemRecord[]}
    />
  );
}
