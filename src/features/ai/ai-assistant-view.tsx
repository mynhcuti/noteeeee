"use client";

import React, { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useLocale } from "next-intl";
import {
  AlertTriangle,
  Check,
  ExternalLink,
  Loader2,
  MessageSquarePlus,
  Send,
  Settings2,
  Sparkles,
  X,
} from "lucide-react";
import { toast } from "sonner";
import type {
  AIConversationRecord,
  AIMessageRecord,
  AIProviderName,
  AIProviderSettingsSafe,
  RelationshipProfile,
  SupportedLocale,
} from "@/types/database";
import {
  askGirlfriendGuideAIAction,
  resolveAIProposedAction,
  saveAISettingsAction,
} from "./actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/primitives";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  PageHeader,
  PaperNoteCard,
} from "@/components/scrapbook/primitives";

const SAMPLE_PROMPTS = {
  vi: [
    "Món ăn và đồ uống yêu thích của cô ấy là gì?",
    "Mình đã từng tặng cô ấy những món quà nào rồi?",
    "Những món nào vẫn còn nằm trong Gift Wishlist?",
    "Còn những lời hứa nào tụi mình chưa hoàn thành?",
    "Tóm tắt các cột mốc kỷ niệm quan trọng của hai đứa.",
  ],
  en: [
    "What are her favorite foods and drinks?",
    "What gifts have I already given her?",
    "Which gifts are still on the wishlist?",
    "What promises are still incomplete?",
    "Summarize our relationship milestones.",
  ],
};

export function AIAssistantView({
  profiles,
  activeProfileId,
  aiSettings,
  conversations,
  activeConversationId,
  messages,
}: {
  profiles: RelationshipProfile[];
  activeProfileId: string | null;
  aiSettings: AIProviderSettingsSafe;
  conversations: AIConversationRecord[];
  activeConversationId: string | null;
  messages: AIMessageRecord[];
}) {
  const locale = useLocale() as SupportedLocale;
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const defaultAuthor = activeProfileId || profiles[0]?.id || "";

  const [authorId, setAuthorId] = useState(defaultAuthor);
  const [question, setQuestion] = useState("");
  const [settingsOpen, setSettingsOpen] = useState(false);

  // Settings modal state
  const [isEnabled, setIsEnabled] = useState(aiSettings.is_enabled);
  const [provider, setProvider] = useState<AIProviderName>(aiSettings.provider);
  const [model, setModel] = useState(aiSettings.model);
  const [baseUrl, setBaseUrl] = useState(aiSettings.base_url ?? "");
  const [newApiKey, setNewApiKey] = useState("");
  const [temperature, setTemperature] = useState(
    String(aiSettings.temperature ?? 0.2)
  );
  const [includeJournal, setIncludeJournal] = useState(
    aiSettings.include_journal_in_context
  );

  const isConfigured =
    aiSettings.has_stored_api_key || aiSettings.has_env_api_key;

  const handleSend = (promptText?: string) => {
    const q = (promptText ?? question).trim();
    if (!q) return;
    startTransition(async () => {
      const res = await askGirlfriendGuideAIAction({
        conversationId: activeConversationId,
        authorProfileId: authorId,
        question: q,
      });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      setQuestion("");
      router.push(`/ai-assistant?c=${res.conversationId}`);
      router.refresh();
    });
  };

  const handleSaveSettings = (e: React.FormEvent) => {
    e.preventDefault();
    startTransition(async () => {
      const res = await saveAISettingsAction({
        isEnabled,
        provider,
        model,
        baseUrl,
        newApiKey: newApiKey || undefined,
        clearStoredKey: false,
        temperature: Number.parseFloat(temperature || "0.2"),
        maxContextItems: aiSettings.max_context_items || 25,
        includeJournalInContext: includeJournal,
      });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success(locale === "vi" ? "Đã lưu cấu hình AI!" : "AI settings saved!");
      setNewApiKey("");
      setSettingsOpen(false);
      router.refresh();
    });
  };

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        badge="2 bọn mình AI · RAG"
        title={
          locale === "vi"
            ? "Trợ Lý AI Kỷ Niệm & Sở Thích"
            : "Grounded Relationship AI Assistant"
        }
        subtitle={
          locale === "vi"
            ? "Trả lời dựa 100% trên dữ liệu thực tế hai bạn đã lưu, phân biệt rõ sự thật đã xác nhận với quan sát và yêu cầu xác nhận trước mọi thao tác thêm dữ liệu."
            : "Grounded strictly in your saved workspace records—never inventing personal facts and always requiring confirmation before saving actions."
        }
        actions={
          <>
            <Button variant="outline" asChild>
              <Link href="/ai-assistant">
                <MessageSquarePlus />
                <span>{locale === "vi" ? "Hội thoại mới" : "New Chat"}</span>
              </Link>
            </Button>
            <Button variant="secondary" onClick={() => setSettingsOpen(true)}>
              <Settings2 />
              <span>{locale === "vi" ? "Cài đặt AI" : "AI Settings"}</span>
            </Button>
          </>
        }
      />

      {!isConfigured && (
        <div className="rounded-2xl border border-amber-300 bg-cream/90 p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-start gap-2.5 text-sm">
            <AlertTriangle className="size-5 text-amber-700 shrink-0 mt-0.5" />
            <div>
              <div className="font-semibold text-foreground">
                {locale === "vi"
                  ? "Chưa cấu hình API Key cho nhà cung cấp AI"
                  : "AI Provider API Key Not Configured Yet"}
              </div>
              <p className="text-xs text-muted-foreground">
                {locale === "vi"
                  ? "Nhấn 'Cài đặt AI' để lưu khóa Gemini / OpenAI (được mã hóa AES-256-GCM trên máy chủ) hoặc thêm GEMINI_API_KEY vào .env.local."
                  : "Open 'AI Settings' to securely store a Gemini or OpenAI API key on the server, or set GEMINI_API_KEY in .env.local."}
              </p>
            </div>
          </div>
          <Button size="sm" onClick={() => setSettingsOpen(true)}>
            {locale === "vi" ? "Thiết lập ngay" : "Configure Key"}
          </Button>
        </div>
      )}

      <div className="grid gap-5 lg:grid-cols-[250px_1fr]">
        {/* Conversation History Sidebar */}
        <aside className="scrapbook-card rounded-2xl p-4 flex flex-col gap-2 h-fit">
          <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground px-1">
            {locale === "vi" ? "Lịch sử trò chuyện" : "Conversations"}
          </div>
          {conversations.length === 0 ? (
            <p className="text-xs text-muted-foreground px-1 py-3">
              {locale === "vi" ? "Chưa có cuộc hội thoại nào." : "No chats yet."}
            </p>
          ) : (
            conversations.map((c) => (
              <Link
                key={c.id}
                href={`/ai-assistant?c=${c.id}`}
                className={`truncate rounded-xl px-3 py-2 text-xs transition-colors ${
                  activeConversationId === c.id
                    ? "bg-secondary font-semibold text-foreground"
                    : "text-muted-foreground hover:bg-secondary/40"
                }`}
              >
                {c.title}
              </Link>
            ))
          )}
        </aside>

        {/* Main Chat Area */}
        <div className="scrapbook-card rounded-3xl p-5 sm:p-6 flex flex-col gap-4 min-h-[540px] justify-between">
          <div className="flex flex-col gap-4 overflow-y-auto max-h-[55vh] pr-1">
            {messages.length === 0 ? (
              <div className="my-auto py-8 flex flex-col items-center text-center gap-4">
                <div className="flex size-12 items-center justify-center rounded-2xl bg-secondary text-primary">
                  <Sparkles className="size-6" />
                </div>
                <div>
                  <h3 className="font-serif text-xl font-semibold">
                    {locale === "vi"
                      ? "Hỏi bất kỳ điều gì về thế giới nhỏ của hai bạn"
                      : "Ask anything from your shared scrapbook"}
                  </h3>
                  <p className="text-xs text-muted-foreground max-w-md mt-1">
                    {locale === "vi"
                      ? "AI sẽ tra cứu hồ sơ, sở thích, món ăn, lời hứa và kỷ niệm (trừ các ghi chú đang khóa mật mã)."
                      : "Retrieves authorized preferences, notes, gifts, events, and memories (excluding locked notes)."}
                  </p>
                </div>
                <div className="flex flex-wrap justify-center gap-2 max-w-xl">
                  {SAMPLE_PROMPTS[locale].map((sp) => (
                    <button
                      key={sp}
                      type="button"
                      disabled={isPending || !isConfigured}
                      onClick={() => handleSend(sp)}
                      className="rounded-full border border-border bg-secondary/50 px-3.5 py-1.5 text-xs text-foreground hover:bg-secondary cursor-pointer disabled:opacity-50"
                    >
                      {sp}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              messages.map((m) => (
                <div
                  key={m.id}
                  className={`flex flex-col gap-2 max-w-2xl ${
                    m.role === "user" ? "self-end items-end" : "self-start"
                  }`}
                >
                  <div
                    className={`rounded-2xl px-4 py-3 text-sm whitespace-pre-line leading-relaxed ${
                      m.role === "user"
                        ? "bg-primary text-primary-foreground"
                        : "bg-secondary/65 border border-border text-foreground"
                    }`}
                  >
                    {m.content}
                  </div>

                  {m.citations && m.citations.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {m.citations.map((cit, i) => (
                        <Link
                          key={`${cit.id}-${i}`}
                          href={cit.url}
                          className="inline-flex items-center gap-1 rounded-full border border-border bg-card px-2.5 py-0.5 text-[11px] text-primary hover:underline"
                        >
                          <span>
                            {cit.module}: {cit.title}
                          </span>
                          <ExternalLink className="size-2.5" />
                        </Link>
                      ))}
                    </div>
                  )}

                  {m.proposed_action && (
                    <PaperNoteCard
                      paperStyle="sticky_cream"
                      className="w-full p-3.5 flex flex-col gap-2"
                    >
                      <div className="flex items-center justify-between">
                        <Badge variant="outline">
                          {locale === "vi"
                            ? "Đề xuất thao tác từ AI"
                            : "Proposed AI Action"}
                        </Badge>
                        <Badge variant="secondary">
                          {m.proposed_action.status}
                        </Badge>
                      </div>
                      <div className="text-xs font-semibold">
                        {m.proposed_action.summary}
                      </div>
                      {m.proposed_action.status === "pending" && (
                        <div className="flex items-center gap-2 pt-1">
                          <Button
                            size="sm"
                            disabled={isPending}
                            onClick={() => {
                              startTransition(async () => {
                                const res = await resolveAIProposedAction({
                                  messageId: m.id,
                                  authorProfileId: authorId,
                                  decision: "confirm",
                                });
                                if (!res.ok) toast.error(res.error);
                                else
                                  toast.success(
                                    locale === "vi"
                                      ? "Đã xác nhận & lưu vào cơ sở dữ liệu!"
                                      : "Confirmed & saved!"
                                  );
                                router.refresh();
                              });
                            }}
                          >
                            <Check />
                            <span>
                              {locale === "vi"
                                ? "Xác nhận & Lưu"
                                : "Confirm & Save"}
                            </span>
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={isPending}
                            onClick={() => {
                              startTransition(async () => {
                                await resolveAIProposedAction({
                                  messageId: m.id,
                                  authorProfileId: authorId,
                                  decision: "reject",
                                });
                                router.refresh();
                              });
                            }}
                          >
                            <X />
                            <span>{locale === "vi" ? "Từ chối" : "Dismiss"}</span>
                          </Button>
                        </div>
                      )}
                    </PaperNoteCard>
                  )}
                </div>
              ))
            )}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSend();
            }}
            className="border-t border-border pt-4 flex flex-col gap-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2">
                <span className="text-muted-foreground">
                  {locale === "vi" ? "Người hỏi:" : "Asking as:"}
                </span>
                {profiles.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setAuthorId(p.id)}
                    className={`rounded-full px-2.5 py-0.5 border cursor-pointer ${
                      authorId === p.id
                        ? "border-primary bg-secondary font-medium"
                        : "border-border text-muted-foreground"
                    }`}
                  >
                    {p.nickname || p.display_name}
                  </button>
                ))}
              </div>
              <span className="text-[11px] text-muted-foreground">
                {aiSettings.provider.toUpperCase()} · {aiSettings.model}
              </span>
            </div>

            <div className="flex gap-2">
              <Textarea
                rows={2}
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                placeholder={
                  locale === "vi"
                    ? "Hỏi về món cô ấy thích, ngày kỷ niệm, quà đã tặng..."
                    : "Ask about saved preferences, gifts, anniversaries..."
                }
                className="min-h-[52px]"
              />
              <Button
                type="submit"
                disabled={isPending || !question.trim()}
                className="h-auto px-5"
              >
                {isPending ? <Loader2 className="animate-spin" /> : <Send />}
              </Button>
            </div>
          </form>
        </div>
      </div>

      {/* AI Settings Dialog */}
      <Dialog open={settingsOpen} onOpenChange={setSettingsOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>
              {locale === "vi" ? "Cấu hình Nhà cung cấp AI" : "AI Provider Settings"}
            </DialogTitle>
            <DialogDescription>
              {locale === "vi"
                ? "API Key được mã hóa AES-256-GCM trên máy chủ và không bao giờ gửi về trình duyệt."
                : "API keys are encrypted server-side and never exposed to client code."}
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSaveSettings} className="flex flex-col gap-4">
            <div className="flex items-center justify-between rounded-xl border border-border px-3.5 py-2.5">
              <span className="text-sm font-medium">
                {locale === "vi" ? "Kích hoạt Trợ lý AI" : "Enable AI Assistant"}
              </span>
              <Switch checked={isEnabled} onCheckedChange={setIsEnabled} />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="flex flex-col gap-1.5">
                <Label>Provider</Label>
                <select
                  value={provider}
                  onChange={(e) => {
                    const next = e.target.value as AIProviderName;
                    setProvider(next);
                    if (next === "gemini") setModel("gemini-2.5-flash");
                    else if (next === "openai") setModel("gpt-4o-mini");
                  }}
                  className="flex h-10 w-full rounded-xl border border-input bg-card px-3 text-sm"
                >
                  <option value="gemini">Google Gemini</option>
                  <option value="openai">OpenAI</option>
                  <option value="compatible">OpenAI-Compatible Custom</option>
                </select>
              </div>
              <div className="flex flex-col gap-1.5">
                <Label>Model</Label>
                <Input
                  value={model}
                  onChange={(e) => setModel(e.target.value)}
                />
              </div>
            </div>

            {provider === "compatible" && (
              <div className="flex flex-col gap-1.5">
                <Label>Base URL</Label>
                <Input
                  value={baseUrl}
                  onChange={(e) => setBaseUrl(e.target.value)}
                  placeholder="https://openrouter.ai/api/v1"
                />
              </div>
            )}

            <div className="flex flex-col gap-1.5">
              <Label>
                API Key{" "}
                {aiSettings.api_key_hint
                  ? `(Saved: ${aiSettings.api_key_hint})`
                  : aiSettings.has_env_api_key
                    ? "(Using server .env key)"
                    : ""}
              </Label>
              <Input
                type="password"
                value={newApiKey}
                onChange={(e) => setNewApiKey(e.target.value)}
                placeholder={
                  locale === "vi"
                    ? "Nhập khóa mới để cập nhật (để trống nếu giữ nguyên)"
                    : "Enter new key to update (leave blank to keep current)"
                }
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-2 items-center">
              <div className="flex flex-col gap-1.5">
                <Label>Temperature (0 - 2)</Label>
                <Input
                  type="number"
                  min="0"
                  max="2"
                  step="0.1"
                  value={temperature}
                  onChange={(e) => setTemperature(e.target.value)}
                />
              </div>
              <label className="flex items-center gap-2 text-xs pt-5">
                <Switch
                  checked={includeJournal}
                  onCheckedChange={setIncludeJournal}
                />
                <span>
                  {locale === "vi"
                    ? "Cho phép tra cứu Nhật ký hằng ngày"
                    : "Include Daily Journal in RAG"}
                </span>
              </label>
            </div>

            <DialogFooter>
              <Button type="submit" disabled={isPending}>
                {isPending && <Loader2 className="animate-spin" />}
                <span>{locale === "vi" ? "Lưu cài đặt" : "Save Settings"}</span>
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
