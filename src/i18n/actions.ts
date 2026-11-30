"use server";

import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { LOCALE_COOKIE_NAME, resolveSupportedLocale } from "./request";
import type { SupportedLocale } from "@/types/database";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function switchLocaleAction(nextLocale: SupportedLocale) {
  const validated = resolveSupportedLocale(nextLocale);
  const cookieStore = await cookies();
  cookieStore.set(LOCALE_COOKIE_NAME, validated, {
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
    sameSite: "lax",
  });

  if (isSupabaseConfigured()) {
    try {
      const supabase = await createSupabaseServerClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (user) {
        const { data: membership } = await supabase
          .from("workspace_members")
          .select("workspace_id")
          .eq("user_id", user.id)
          .limit(1)
          .maybeSingle();
        if (membership?.workspace_id) {
          await supabase
            .from("workspaces")
            .update({ default_language: validated })
            .eq("id", membership.workspace_id);
        }
      }
    } catch {
      // Cookie locale still updates immediately even if DB sync is unavailable.
    }
  }

  revalidatePath("/", "layout");
  return { ok: true, locale: validated };
}
