import { createSupabaseServerClient } from "@/lib/supabase/server";
import { requireWorkspaceContext } from "@/lib/workspace/server";
import { AIAssistantView } from "@/features/ai/ai-assistant-view";
import type {
  AIConversationRecord,
  AIMessageRecord,
  AIProviderName,
  AIProviderSettingsSafe,
} from "@/types/database";

export default async function AIAssistantPage({
  searchParams,
}: {
  searchParams: Promise<{ c?: string }>;
}) {
  const ctx = await requireWorkspaceContext();
  const params = await searchParams;
  const supabase = await createSupabaseServerClient();

  const [{ data: rawSettings }, { data: conversations }] = await Promise.all([
    supabase
      .from("ai_provider_settings")
      .select(
        "id, workspace_id, is_enabled, provider, model, base_url, encrypted_api_key, api_key_hint, temperature, max_context_items, include_journal_in_context, updated_at"
      )
      .eq("workspace_id", ctx.workspace.id)
      .maybeSingle(),
    supabase
      .from("ai_conversations")
      .select("*")
      .eq("workspace_id", ctx.workspace.id)
      .order("updated_at", { ascending: false })
      .limit(25),
  ]);

  const typedConvs = (conversations ?? []) as AIConversationRecord[];
  const activeConvId =
    params.c && typedConvs.some((c) => c.id === params.c)
      ? params.c
      : typedConvs[0]?.id ?? null;

  const { data: rawMessages } = activeConvId
    ? await supabase
        .from("ai_messages")
        .select("*")
        .eq("conversation_id", activeConvId)
        .eq("workspace_id", ctx.workspace.id)
        .order("created_at", { ascending: true })
    : { data: [] };

  const provider = ((rawSettings?.provider as AIProviderName | undefined) ??
    (process.env.AI_PROVIDER as AIProviderName | undefined) ??
    "gemini");

  const hasEnvKey = Boolean(
    provider === "gemini"
      ? process.env.GEMINI_API_KEY
      : process.env.OPENAI_API_KEY || process.env.OPENAI_COMPATIBLE_API_KEY
  );

  // Never send encrypted_api_key to client
  const safeSettings: AIProviderSettingsSafe = {
    id: rawSettings?.id ?? ctx.workspace.id,
    workspace_id: ctx.workspace.id,
    is_enabled: rawSettings?.is_enabled ?? true,
    provider,
    model:
      (rawSettings?.model as string | undefined) ||
      process.env.AI_MODEL ||
      "gemini-2.5-flash",
    base_url: (rawSettings?.base_url as string | null) ?? null,
    has_stored_api_key: Boolean(rawSettings?.encrypted_api_key),
    api_key_hint: (rawSettings?.api_key_hint as string | null) ?? null,
    has_env_api_key: hasEnvKey,
    temperature: Number(rawSettings?.temperature ?? 0.2),
    max_context_items: Number(rawSettings?.max_context_items ?? 25),
    include_journal_in_context: Boolean(
      rawSettings?.include_journal_in_context ?? true
    ),
    updated_at: rawSettings?.updated_at ?? new Date().toISOString(),
  };

  return (
    <AIAssistantView
      profiles={ctx.profiles}
      activeProfileId={ctx.activeProfileId}
      aiSettings={safeSettings}
      conversations={typedConvs}
      activeConversationId={activeConvId}
      messages={(rawMessages ?? []) as AIMessageRecord[]}
    />
  );
}
