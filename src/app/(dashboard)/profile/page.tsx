import { createSupabaseServerClient } from "@/lib/supabase/server";
import { requireWorkspaceContext } from "@/lib/workspace/server";
import { ProfileView } from "@/features/profile/profile-view";
import type { PersonalInformationRecord } from "@/types/database";

export default async function ProfilePage() {
  const ctx = await requireWorkspaceContext();
  const supabase = await createSupabaseServerClient();

  const { data: records } = await supabase
    .from("personal_information")
    .select("*")
    .eq("workspace_id", ctx.workspace.id)
    .order("created_at", { ascending: false });

  return (
    <ProfileView
      workspace={ctx.workspace}
      profiles={ctx.profiles}
      activeProfileId={ctx.activeProfileId}
      records={(records ?? []) as PersonalInformationRecord[]}
    />
  );
}
