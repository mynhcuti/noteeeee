"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  logWorkspaceActivity,
  requireWorkspaceContext,
} from "@/lib/workspace/server";
import {
  checkRateLimit,
  decryptSecret,
  encryptSecret,
  maskApiKey,
} from "@/lib/security/crypto";
import { createAIProviderAdapter } from "@/lib/ai/providers";
import {
  buildGroundedSystemPrompt,
  retrieveGroundedWorkspaceContext,
} from "@/lib/ai/retrieval";
import type { AIProposedAction, AIProviderName } from "@/types/database";

function resolveEnvKeyForProvider(provider: AIProviderName): string | null {
  if (provider === "gemini") {
    return process.env.GEMINI_API_KEY?.trim() || null;
  }
  if (provider === "openai") {
    return process.env.OPENAI_API_KEY?.trim() || null;
  }
  return (
    process.env.OPENAI_COMPATIBLE_API_KEY?.trim() ||
    process.env.OPENAI_API_KEY?.trim() ||
    null
  );
}

const aiSettingsSchema = z.object({
  isEnabled: z.boolean(),
  provider: z.enum(["gemini", "openai", "compatible"]),
  model: z.string().trim().min(1).max(100),
  baseUrl: z.string().trim().optional(),
  newApiKey: z.string().trim().optional(),
  clearStoredKey: z.boolean().default(false),
  temperature: z.number().min(0).max(2),
  maxContextItems: z.number().int().min(5).max(100),
  includeJournalInContext: z.boolean(),
});

export async function saveAISettingsAction(
  input: z.infer<typeof aiSettingsSchema>
) {
  const ctx = await requireWorkspaceContext();
  const parsed = aiSettingsSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid AI settings",
    };
  }
  const d = parsed.data;
  const supabase = await createSupabaseServerClient();

  const updatePayload: Record<string, unknown> = {
    workspace_id: ctx.workspace.id,
    is_enabled: d.isEnabled,
    provider: d.provider,
    model: d.model,
    base_url: d.baseUrl || null,
    temperature: d.temperature,
    max_context_items: d.maxContextItems,
    include_journal_in_context: d.includeJournalInContext,
  };

  if (d.clearStoredKey) {
    updatePayload.encrypted_api_key = null;
    updatePayload.api_key_hint = null;
  } else if (d.newApiKey && d.newApiKey.length >= 8) {
    updatePayload.encrypted_api_key = encryptSecret(d.newApiKey);
    updatePayload.api_key_hint = maskApiKey(d.newApiKey);
  }

  const { error } = await supabase
    .from("ai_provider_settings")
    .upsert(updatePayload, { onConflict: "workspace_id" });

  if (error) return { ok: false, error: error.message };
  revalidatePath("/ai-assistant");
  revalidatePath("/settings");
  return { ok: true };
}

export async function askGirlfriendGuideAIAction(params: {
  conversationId?: string | null;
  authorProfileId: string;
  question: string;
}) {
  const ctx = await requireWorkspaceContext();
  const cleanQuestion = params.question.trim();
  if (!cleanQuestion) {
    return { ok: false, error: "Please enter a question." };
  }

  const rate = checkRateLimit(`ai:${ctx.user.id}`, 15, 60_000);
  if (!rate.allowed) {
    return {
      ok: false,
      error: `Vui lòng đợi ${rate.retryAfterSeconds}s trước khi gửi câu hỏi tiếp theo.`,
    };
  }

  const supabase = await createSupabaseServerClient();

  const { data: settingsRow } = await supabase
    .from("ai_provider_settings")
    .select("*")
    .eq("workspace_id", ctx.workspace.id)
    .maybeSingle();

  const isEnabled = settingsRow?.is_enabled ?? true;
  if (!isEnabled) {
    return {
      ok: false,
      error: "AI Assistant is currently disabled in Settings.",
    };
  }

  const provider = (settingsRow?.provider ??
    process.env.AI_PROVIDER ??
    "gemini") as AIProviderName;
  const model =
    (settingsRow?.model as string | undefined) ||
    process.env.AI_MODEL ||
    (provider === "gemini" ? "gemini-2.5-flash" : "gpt-4o-mini");

  const decryptedKey = settingsRow?.encrypted_api_key
    ? decryptSecret(settingsRow.encrypted_api_key as string)
    : null;
  const apiKey = decryptedKey || resolveEnvKeyForProvider(provider);

  if (!apiKey) {
    return {
      ok: false,
      error:
        "Chưa cấu hình API Key cho Trợ lý AI. Vui lòng nhập khóa Gemini/OpenAI trong phần Cài đặt AI hoặc biến môi trường máy chủ.",
    };
  }

  let conversationId = params.conversationId ?? null;
  if (!conversationId) {
    const { data: createdConv, error: convErr } = await supabase
      .from("ai_conversations")
      .insert({
        workspace_id: ctx.workspace.id,
        author_profile_id: params.authorProfileId,
        title: cleanQuestion.slice(0, 70),
      })
      .select("id")
      .single();
    if (convErr || !createdConv) {
      return { ok: false, error: convErr?.message ?? "Failed to start chat." };
    }
    conversationId = createdConv.id as string;
  }

  await supabase.from("ai_messages").insert({
    workspace_id: ctx.workspace.id,
    conversation_id: conversationId,
    author_profile_id: params.authorProfileId,
    role: "user",
    content: cleanQuestion,
  });

  const { data: recentMsgs } = await supabase
    .from("ai_messages")
    .select("role, content")
    .eq("conversation_id", conversationId)
    .order("created_at", { ascending: true })
    .limit(10);

  const rag = await retrieveGroundedWorkspaceContext({
    supabase,
    workspaceId: ctx.workspace.id,
    query: cleanQuestion,
    maxItems: Number(settingsRow?.max_context_items ?? 25),
    includeJournal: Boolean(settingsRow?.include_journal_in_context ?? true),
  });

  const systemPrompt = buildGroundedSystemPrompt(
    rag.formattedContext,
    new Date().toISOString().slice(0, 10)
  );

  try {
    const adapter = createAIProviderAdapter(provider);
    const generation = await adapter.generateGroundedResponse({
      apiKey,
      model,
      baseUrl:
        (settingsRow?.base_url as string | null) ??
        process.env.OPENAI_COMPATIBLE_BASE_URL ??
        null,
      temperature: Number(settingsRow?.temperature ?? 0.2),
      systemPrompt,
      messages: ((recentMsgs ?? []) as Array<{
        role: "user" | "assistant" | "system";
        content: string;
      }>),
    });

    await supabase.from("ai_messages").insert({
      workspace_id: ctx.workspace.id,
      conversation_id: conversationId,
      role: "assistant",
      content: generation.answer,
      citations: rag.citations,
      proposed_action: generation.proposedAction,
    });

    revalidatePath("/ai-assistant");
    return { ok: true, conversationId };
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error
          ? err.message
          : "Không thể kết nối nhà cung cấp AI.",
    };
  }
}

export async function resolveAIProposedAction(params: {
  messageId: string;
  authorProfileId: string;
  decision: "confirm" | "reject";
}) {
  const ctx = await requireWorkspaceContext();
  const supabase = await createSupabaseServerClient();

  const { data: msg } = await supabase
    .from("ai_messages")
    .select("id, proposed_action")
    .eq("id", params.messageId)
    .eq("workspace_id", ctx.workspace.id)
    .single();

  if (!msg || !msg.proposed_action) {
    return { ok: false, error: "Action proposal not found." };
  }

  const proposal = msg.proposed_action as AIProposedAction;
  if (proposal.status !== "pending") {
    return { ok: false, error: "This action has already been processed." };
  }

  if (params.decision === "reject") {
    await supabase
      .from("ai_messages")
      .update({
        proposed_action: { ...proposal, status: "rejected" },
      })
      .eq("id", params.messageId);
    revalidatePath("/ai-assistant");
    return { ok: true };
  }

  const p = proposal.payload;
  const title = String(p.title || p.name || proposal.summary || "AI Item").slice(
    0,
    160
  );

  if (proposal.type === "create_note") {
    await supabase.from("notes").insert({
      workspace_id: ctx.workspace.id,
      author_profile_id: params.authorProfileId,
      title,
      content: String(p.content || ""),
      category_name: "AI Notes",
      paper_style: "lined",
    });
    revalidatePath("/notes");
  } else if (proposal.type === "create_task") {
    await supabase.from("tasks").insert({
      workspace_id: ctx.workspace.id,
      author_profile_id: params.authorProfileId,
      title,
      description: p.content ? String(p.content) : null,
      due_date:
        typeof p.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(p.date)
          ? p.date
          : null,
      status: "pending",
      priority: "medium",
    });
    revalidatePath("/tasks");
  } else if (proposal.type === "create_wishlist_item") {
    await supabase.from("gift_wishlist").insert({
      workspace_id: ctx.workspace.id,
      author_profile_id: params.authorProfileId,
      name: title,
      notes: p.content ? String(p.content) : null,
      estimated_price:
        typeof p.estimatedPrice === "number" && p.estimatedPrice >= 0
          ? p.estimatedPrice
          : null,
      currency: ctx.workspace.default_currency,
    });
    revalidatePath("/gifts");
  } else if (proposal.type === "create_event") {
    const localDate =
      typeof p.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(p.date)
        ? p.date
        : new Date().toISOString().slice(0, 10);
    await supabase.from("events").insert({
      workspace_id: ctx.workspace.id,
      author_profile_id: params.authorProfileId,
      title,
      description: p.content ? String(p.content) : null,
      local_date: localDate,
      start_at: new Date(`${localDate}T09:00:00`).toISOString(),
      category: "custom",
    });
    revalidatePath("/calendar");
  }

  await supabase
    .from("ai_messages")
    .update({
      proposed_action: { ...proposal, status: "confirmed" },
    })
    .eq("id", params.messageId);

  await logWorkspaceActivity({
    workspaceId: ctx.workspace.id,
    authorProfileId: params.authorProfileId,
    entityType: "ai_action",
    action: "confirmed",
    summary: `Confirmed AI action: ${proposal.summary}`,
  });

  revalidatePath("/ai-assistant");
  revalidatePath("/dashboard");
  return { ok: true };
}
