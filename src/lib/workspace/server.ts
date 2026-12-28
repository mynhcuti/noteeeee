import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type {
  AppSettings,
  RelationshipProfile,
  Workspace,
  WorkspaceContextData,
} from "@/types/database";

export const ACTIVE_PROFILE_COOKIE = "gg_active_profile";

// The layout and page share the same lookup only during this render.
export const getOptionalWorkspaceContext = cache(loadWorkspaceContext);

async function loadWorkspaceContext(): Promise<{
  configured: boolean;
  authenticated: boolean;
  needsOnboarding: boolean;
  userEmail?: string;
  userId?: string;
  context: WorkspaceContextData | null;
}> {
  if (!isSupabaseConfigured()) {
    return {
      configured: false,
      authenticated: false,
      needsOnboarding: false,
      context: null,
    };
  }

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return {
      configured: true,
      authenticated: false,
      needsOnboarding: false,
      context: null,
    };
  }

  const { data: membership } = await supabase
    .from("workspace_members")
    .select("workspace_id")
    .eq("user_id", user.id)
    .order("created_at", { ascending: true })
    .limit(1)
    .maybeSingle();

  if (!membership?.workspace_id) {
    return {
      configured: true,
      authenticated: true,
      needsOnboarding: true,
      userId: user.id,
      userEmail: user.email ?? "",
      context: null,
    };
  }

  const workspaceId = membership.workspace_id as string;

  const [
    { data: workspace },
    { data: profiles },
    { data: settings },
    { count: unreadCount },
  ] = await Promise.all([
    supabase.from("workspaces").select("*").eq("id", workspaceId).single(),
    supabase
      .from("relationship_profiles")
      .select("*")
      .eq("workspace_id", workspaceId)
      .order("slot", { ascending: true }),
    supabase
      .from("app_settings")
      .select("*")
      .eq("workspace_id", workspaceId)
      .maybeSingle(),
    supabase
      .from("notifications")
      .select("id", { count: "exact", head: true })
      .eq("workspace_id", workspaceId)
      .eq("is_read", false)
      .eq("is_dismissed", false),
  ]);

  if (!workspace || !profiles || profiles.length < 2) {
    return {
      configured: true,
      authenticated: true,
      needsOnboarding: true,
      userId: user.id,
      userEmail: user.email ?? "",
      context: null,
    };
  }

  const cookieStore = await cookies();
  const savedActiveId = cookieStore.get(ACTIVE_PROFILE_COOKIE)?.value ?? null;
  const typedProfiles = profiles as RelationshipProfile[];
  const validActiveId = typedProfiles.some((p) => p.id === savedActiveId)
    ? savedActiveId
    : null;

  const defaultSettings: AppSettings = (settings as AppSettings | null) ?? {
    id: workspaceId,
    workspace_id: workspaceId,
    dashboard_widgets: [
      "welcome",
      "couple_summary",
      "duration",
      "countdown",
      "upcoming_dates",
      "memories",
      "journal",
      "events",
      "tasks",
      "promises",
      "wishlist",
      "places",
      "quick_note",
      "ai_shortcut",
      "monthly_summary",
    ],
    hidden_widgets: [],
    theme_mode: "light",
    reduce_motion: false,
    date_format: "dd/MM/yyyy",
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };

  return {
    configured: true,
    authenticated: true,
    needsOnboarding: false,
    userId: user.id,
    userEmail: user.email ?? "",
    context: {
      user: {
        id: user.id,
        email: user.email ?? "",
      },
      workspace: workspace as Workspace,
      profiles: typedProfiles,
      settings: defaultSettings,
      activeProfileId: validActiveId,
      unreadNotificationsCount: unreadCount ?? 0,
    },
  };
}

export async function requireWorkspaceContext(): Promise<WorkspaceContextData> {
  const result = await getOptionalWorkspaceContext();
  if (!result.configured || !result.authenticated) {
    redirect("/login");
  }
  if (result.needsOnboarding || !result.context) {
    redirect("/onboarding");
  }
  return result.context;
}

export async function logWorkspaceActivity(params: {
  workspaceId: string;
  authorProfileId?: string | null;
  entityType: string;
  entityId?: string | null;
  action: string;
  summary: string;
  metadata?: Record<string, unknown>;
}) {
  try {
    const supabase = await createSupabaseServerClient();
    await supabase.from("activity_logs").insert({
      workspace_id: params.workspaceId,
      author_profile_id: params.authorProfileId ?? null,
      entity_type: params.entityType,
      entity_id: params.entityId ?? null,
      action: params.action,
      summary: params.summary,
      metadata: params.metadata ?? {},
    });
  } catch {
    // Non-blocking audit logging
  }
}
