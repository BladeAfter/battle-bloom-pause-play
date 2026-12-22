import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";
const openTelegram = createServerFn({ method: "POST" })
  .inputValidator(z.string().min(1).max(16384))
  .handler(async ({ data }) => {
    const { telegramLogin } = await import("./telegram.server");
    return telegramLogin(data);
  });
type Insets = Partial<Record<"top" | "left" | "bottom" | "right", number>>;
type MiniApp = {
  requestWriteAccess?: (callback:(ok:boolean)=>void)=>void;
  shareMessage?: (id: string) => void;
  isVersionAtLeast?: (v: string) => boolean;
  openTelegramLink?: (url: string) => void;
  initDataUnsafe?: {
    user?: {
      id: number;
      first_name: string;
      language_code?: string;
      last_name?: string;
      username?: string;
      photo_url?: string;
    };
  };
  initData: string;
  ready: () => void;
  viewportHeight?: number;
  viewportStableHeight?: number;
  safeAreaInset?: Insets;
  contentSafeAreaInset?: Insets;
  onEvent?: (name: string, fn: () => void) => void;
  offEvent?: (name: string, fn: () => void) => void;
};
export function miniApp() {
  return (window as Window & { Telegram?: { WebApp?: MiniApp } }).Telegram?.WebApp;
}
// Only reuse a session established by a verified login in this Mini App launch.
let verified: { launch: string; userId: string } | undefined;
let pending: { launch: string; result: Promise<boolean> } | undefined;
async function connect(launch: string) {
  if (!launch) {
    const { data, error } = await supabase.auth.getUser();
    if (error && error.name !== "AuthSessionMissingError") throw error;
    return !!data.user;
  }
  if (verified?.launch === launch) {
    const { data } = await supabase.auth.getUser();
    if (data.user?.id === verified.userId) return true;
    verified = undefined;
  }
  const token_hash = await openTelegram({ data: launch });
  if (!token_hash) throw Error("Telegram indisponível");
  const result = await supabase.auth.verifyOtp({ type: "email", token_hash });
  if (result.error || !result.data.session) throw Error("Telegram indisponível");
  verified = { launch, userId: result.data.session.user.id };
  return true;
}
export function connected(): Promise<boolean> {
  const app = miniApp();
  app?.ready();
  const launch = app?.initData ?? "";
  // A Mini App launch without signed data must never resume another browser session.
  if (!launch && (app?.initDataUnsafe?.user || /(?:^|[?#&])tgWebAppData=/.test(window.location.hash))) {
    return Promise.reject(Error("telegram-login"));
  }
  if (pending) {
    if (pending.launch === launch) return pending.result;
    return pending.result.then(connected, connected);
  }
  const result = connect(launch)
    .catch(() => {
      throw Error(launch ? "telegram-login" : "garden-load");
    })
    .finally(() => {
      pending = undefined;
    });
  pending = { launch, result };
  return result;
}
