"use server";

import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getAppUrl, isSupabaseConfigured } from "@/lib/supabase/env";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { checkRateLimit } from "@/lib/security/crypto";
import { ACTIVE_PROFILE_COOKIE } from "@/lib/workspace/server";
import { LOCALE_COOKIE_NAME } from "@/i18n/request";

const authCredentialsSchema = z.object({
  email: z.string().trim().email("Email không hợp lệ / Invalid email address."),
  password: z
    .string()
    .min(8, "Mật khẩu cần ít nhất 8 ký tự / Password must be at least 8 characters."),
});

const onboardingSchema = z.object({
  workspaceName: z.string().trim().min(2).max(80),
  tagline: z.string().trim().max(140).optional(),
  relationshipStartDate: z
    .string()
    .trim()
    .optional()
    .refine(
      (val) => !val || /^\d{4}-\d{2}-\d{2}$/.test(val),
      "Invalid date format"
    ),
  defaultCurrency: z.enum(["VND", "USD", "EUR", "JPY", "KRW", "SGD"]),
  defaultLanguage: z.enum(["vi", "en"]),
  personAName: z.string().trim().min(1, "Vui lòng nhập tên Person A").max(60),
  personANickname: z.string().trim().max(50).optional(),
  personAColor: z.string().regex(/^#[0-9A-Fa-f]{6}$/).default("#C97895"),
  personBName: z.string().trim().min(1, "Vui lòng nhập tên Person B").max(60),
  personBNickname: z.string().trim().max(50).optional(),
  personBColor: z.string().regex(/^#[0-9A-Fa-f]{6}$/).default("#7C9EB2"),
  herSlot: z.enum(["person_a", "person_b"]),
});

export async function signInAction(input: z.infer<typeof authCredentialsSchema>) {
  if (!isSupabaseConfigured()) {
    return {
      ok: false,
      error: "Chưa cấu hình biến môi trường Supabase trong .env.local.",
    };
  }

  const parsed = authCredentialsSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Dữ liệu không hợp lệ.",
    };
  }

  const rate = checkRateLimit(`signin:${parsed.data.email.toLowerCase()}`, 10, 60_000);
  if (!rate.allowed) {
    return {
      ok: false,
      error: `Quá nhiều lần thử. Vui lòng đợi ${rate.retryAfterSeconds} giây.`,
    };
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.signInWithPassword({
    email: parsed.data.email,
    password: parsed.data.password,
  });

  if (error) {
    return {
      ok: false,
      error: "Email hoặc mật khẩu không đúng.",
    };
  }

  revalidatePath("/", "layout");
  return { ok: true };
}

export async function signUpSharedAccountAction(
  input: z.infer<typeof authCredentialsSchema>
) {
  if (!isSupabaseConfigured()) {
    return {
      ok: false,
      error: "Chưa cấu hình biến môi trường Supabase trong .env.local.",
    };
  }

  const parsed = authCredentialsSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Dữ liệu không hợp lệ.",
    };
  }

  const rate = checkRateLimit(`signup:${parsed.data.email.toLowerCase()}`, 5, 60_000);
  if (!rate.allowed) {
    return {
      ok: false,
      error: `Quá nhiều lần thử. Vui lòng đợi ${rate.retryAfterSeconds} giây.`,
    };
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: {
      emailRedirectTo: `${getAppUrl()}/auth/callback?next=/onboarding`,
    },
  });

  if (error) {
    return { ok: false, error: error.message };
  }

  const requiresEmailConfirmation = Boolean(data.user && !data.session);
  revalidatePath("/", "layout");
  return {
    ok: true,
    requiresEmailConfirmation,
  };
}

export async function signOutAction() {
  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    await supabase.auth.signOut();
  }
  const cookieStore = await cookies();
  cookieStore.delete(ACTIVE_PROFILE_COOKIE);
  redirect("/login");
}

export async function requestPasswordResetAction(email: string) {
  if (!isSupabaseConfigured()) {
    return { ok: false, error: "Supabase chưa được cấu hình." };
  }
  const emailParsed = z.string().trim().email().safeParse(email);
  if (!emailParsed.success) {
    return { ok: false, error: "Địa chỉ email không hợp lệ." };
  }

  const rate = checkRateLimit(`reset:${emailParsed.data.toLowerCase()}`, 4, 60_000);
  if (!rate.allowed) {
    return {
      ok: false,
      error: `Vui lòng đợi ${rate.retryAfterSeconds} giây trước khi gửi lại.`,
    };
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.resetPasswordForEmail(emailParsed.data, {
    redirectTo: `${getAppUrl()}/auth/callback?next=/reset-password?mode=update`,
  });

  if (error) {
    return { ok: false, error: error.message };
  }
  return { ok: true };
}

export async function updatePasswordAction(newPassword: string) {
  if (!isSupabaseConfigured()) {
    return { ok: false, error: "Supabase chưa được cấu hình." };
  }
  if (!newPassword || newPassword.length < 8) {
    return { ok: false, error: "Mật khẩu mới phải có ít nhất 8 ký tự." };
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.updateUser({ password: newPassword });
  if (error) {
    return { ok: false, error: error.message };
  }
  return { ok: true };
}

export async function completeOnboardingAction(
  rawInput: z.infer<typeof onboardingSchema>
) {
  if (!isSupabaseConfigured()) {
    return { ok: false, error: "Supabase chưa được cấu hình." };
  }

  const parsed = onboardingSchema.safeParse(rawInput);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Thông tin khởi tạo chưa hợp lệ.",
    };
  }

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { ok: false, error: "Phiên đăng nhập đã hết hạn." };
  }

  // Idempotency check if workspace already created for this account
  const { data: existingMember } = await supabase
    .from("workspace_members")
    .select("workspace_id")
    .eq("user_id", user.id)
    .limit(1)
    .maybeSingle();

  if (existingMember?.workspace_id) {
    return { ok: true, workspaceId: existingMember.workspace_id };
  }

  const d = parsed.data;

  const { data: workspace, error: wsError } = await supabase
    .from("workspaces")
    .insert({
      name: d.workspaceName,
      tagline:
        d.tagline?.trim() || "Our little world, beautifully remembered.",
      relationship_start_date: d.relationshipStartDate || null,
      default_currency: d.defaultCurrency,
      default_language: d.defaultLanguage,
      created_by: user.id,
    })
    .select("*")
    .single();

  if (wsError || !workspace) {
    return {
      ok: false,
      error: wsError?.message ?? "Không thể tạo không gian lưu niệm.",
    };
  }

  const { error: memberError } = await supabase
    .from("workspace_members")
    .insert({
      workspace_id: workspace.id,
      user_id: user.id,
      role: "owner",
    });

  if (memberError) {
    return { ok: false, error: memberError.message };
  }

  await supabase
    .from("profiles")
    .upsert({ id: user.id, email: user.email, default_workspace_id: workspace.id });

  const { data: createdProfiles, error: profError } = await supabase
    .from("relationship_profiles")
    .insert([
      {
        workspace_id: workspace.id,
        slot: "person_a",
        display_name: d.personAName,
        nickname: d.personANickname?.trim() || null,
        preferred_language: d.defaultLanguage,
        profile_color: d.personAColor,
        is_her_profile: d.herSlot === "person_a",
      },
      {
        workspace_id: workspace.id,
        slot: "person_b",
        display_name: d.personBName,
        nickname: d.personBNickname?.trim() || null,
        preferred_language: d.defaultLanguage,
        profile_color: d.personBColor,
        is_her_profile: d.herSlot === "person_b",
      },
    ])
    .select("*");

  if (profError) {
    return { ok: false, error: profError.message };
  }

  await Promise.all([
    supabase.from("app_settings").insert({ workspace_id: workspace.id }),
    supabase.from("notification_preferences").insert({
      workspace_id: workspace.id,
      email_recipient: user.email ?? null,
    }),
    supabase.from("ai_provider_settings").insert({ workspace_id: workspace.id }),
  ]);

  const cookieStore = await cookies();
  cookieStore.set(LOCALE_COOKIE_NAME, d.defaultLanguage, {
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
    sameSite: "lax",
  });

  if (createdProfiles && createdProfiles[0]?.id) {
    cookieStore.set(ACTIVE_PROFILE_COOKIE, createdProfiles[0].id, {
      path: "/",
      maxAge: 60 * 60 * 24 * 90,
      sameSite: "lax",
    });
  }

  revalidatePath("/", "layout");
  return { ok: true, workspaceId: workspace.id };
}

export async function setActiveProfileCookieAction(profileId: string) {
  const cookieStore = await cookies();
  if (!profileId) {
    cookieStore.delete(ACTIVE_PROFILE_COOKIE);
  } else {
    cookieStore.set(ACTIVE_PROFILE_COOKIE, profileId, {
      path: "/",
      maxAge: 60 * 60 * 24 * 90,
      sameSite: "lax",
    });
  }
  revalidatePath("/", "layout");
  return { ok: true };
}
