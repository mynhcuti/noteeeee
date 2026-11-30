import { createSupabaseServerClient } from "@/lib/supabase/server";
import { requireWorkspaceContext } from "@/lib/workspace/server";
import { GiftsView } from "@/features/gifts/gifts-view";
import type { GiftRecord, GiftWishlistRecord } from "@/types/database";

export default async function GiftsPage() {
  const ctx = await requireWorkspaceContext();
  const supabase = await createSupabaseServerClient();

  const [{ data: wishlist }, { data: gifts }] = await Promise.all([
    supabase
      .from("gift_wishlist")
      .select("*")
      .eq("workspace_id", ctx.workspace.id)
      .order("created_at", { ascending: false }),
    supabase
      .from("gifts")
      .select("*")
      .eq("workspace_id", ctx.workspace.id)
      .order("given_date", { ascending: false }),
  ]);

  return (
    <GiftsView
      profiles={ctx.profiles}
      activeProfileId={ctx.activeProfileId}
      defaultCurrency={ctx.workspace.default_currency}
      wishlist={(wishlist ?? []) as GiftWishlistRecord[]}
      gifts={(gifts ?? []) as GiftRecord[]}
    />
  );
}
