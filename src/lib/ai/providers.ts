import type { AIProposedAction, AIProviderName } from "@/types/database";

export interface AIMessageInput {
  role: "system" | "user" | "assistant";
  content: string;
}

export interface AIGenerationResult {
  answer: string;
  proposedAction: AIProposedAction | null;
}

export interface AIProvider {
  readonly name: AIProviderName;
  generateGroundedResponse(params: {
    apiKey: string;
    model: string;
    baseUrl?: string | null;
    temperature: number;
    systemPrompt: string;
    messages: AIMessageInput[];
  }): Promise<AIGenerationResult>;
}

function parseModelJsonOrText(rawText: string): AIGenerationResult {
  const trimmed = rawText.trim();
  const fencedMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fencedMatch ? fencedMatch[1].trim() : trimmed;

  try {
    const parsed = JSON.parse(candidate) as {
      answer?: string;
      proposed_action?: {
        type?: string;
        summary?: string;
        payload?: Record<string, unknown>;
      } | null;
    };
    if (typeof parsed.answer === "string") {
      const validActionTypes = new Set([
        "create_note",
        "create_event",
        "create_task",
        "create_wishlist_item",
      ]);
      const rawAct = parsed.proposed_action;
      const proposedAction: AIProposedAction | null =
        rawAct &&
        typeof rawAct.type === "string" &&
        validActionTypes.has(rawAct.type) &&
        rawAct.payload
          ? {
              type: rawAct.type as AIProposedAction["type"],
              status: "pending",
              summary: rawAct.summary || rawAct.type,
              payload: rawAct.payload,
            }
          : null;

      return {
        answer: parsed.answer,
        proposedAction,
      };
    }
  } catch {
    // Plain text fallback
  }

  return {
    answer: rawText.trim(),
    proposedAction: null,
  };
}

export class GeminiProvider implements AIProvider {
  readonly name = "gemini" as const;

  async generateGroundedResponse(params: {
    apiKey: string;
    model: string;
    temperature: number;
    systemPrompt: string;
    messages: AIMessageInput[];
  }): Promise<AIGenerationResult> {
    const modelId = params.model || "gemini-2.5-flash";
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      modelId
    )}:generateContent?key=${encodeURIComponent(params.apiKey)}`;

    const contents = params.messages
      .filter((m) => m.role !== "system")
      .map((m) => ({
        role: m.role === "assistant" ? "model" : "user",
        parts: [{ text: m.content }],
      }));

    const res = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        systemInstruction: {
          parts: [{ text: params.systemPrompt }],
        },
        contents,
        generationConfig: {
          temperature: params.temperature,
          responseMimeType: "application/json",
        },
      }),
    });

    if (!res.ok) {
      const errBody = await res.text();
      throw new Error(`Gemini API error (${res.status}): ${errBody.slice(0, 220)}`);
    }

    const json = (await res.json()) as {
      candidates?: Array<{
        content?: { parts?: Array<{ text?: string }> };
      }>;
    };
    const text =
      json.candidates?.[0]?.content?.parts
        ?.map((p) => p.text ?? "")
        .join("") ?? "";
    return parseModelJsonOrText(text);
  }
}

export class OpenAIProvider implements AIProvider {
  readonly name: AIProviderName;

  constructor(name: AIProviderName = "openai") {
    this.name = name;
  }

  async generateGroundedResponse(params: {
    apiKey: string;
    model: string;
    baseUrl?: string | null;
    temperature: number;
    systemPrompt: string;
    messages: AIMessageInput[];
  }): Promise<AIGenerationResult> {
    const cleanBase = (
      params.baseUrl?.trim() || "https://api.openai.com/v1"
    ).replace(/\/$/, "");
    const endpoint = `${cleanBase}/chat/completions`;

    const chatMessages = [
      { role: "system", content: params.systemPrompt },
      ...params.messages.filter((m) => m.role !== "system"),
    ];

    const res = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${params.apiKey}`,
      },
      body: JSON.stringify({
        model: params.model || "gpt-4o-mini",
        temperature: params.temperature,
        messages: chatMessages,
      }),
    });

    if (!res.ok) {
      const errBody = await res.text();
      throw new Error(`AI Provider error (${res.status}): ${errBody.slice(0, 220)}`);
    }

    const json = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const text = json.choices?.[0]?.message?.content ?? "";
    return parseModelJsonOrText(text);
  }
}

export function createAIProviderAdapter(provider: AIProviderName): AIProvider {
  if (provider === "gemini") {
    return new GeminiProvider();
  }
  return new OpenAIProvider(provider);
}
