import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";
const openTelegram = createServerFn({ method: "POST" })
  .inputValidator(z.string().min(1).max(16384))
  .handler(async ({ data }) => {
    const { telegramLogin } = await import("./telegram.server");
    return telegramLogin(data);
  });
type Insets = Partial<Record<"top"|"left"|"bottom"|"right", number>>;
type MiniApp = { shareMessage?:(id:string)=>void; isVersionAtLeast?:(v:string)=>boolean; openTelegramLink?:(url:string)=>void; initDataUnsafe?:{user?:{id:number;first_name:string;last_name?:string;username?:string;photo_url?:string}}; initData:string;ready:()=>void;viewportStableHeight?:number;safeAreaInset?:Insets;contentSafeAreaInset?:Insets;onEvent?:(name:string,fn:()=>void)=>void;offEvent?:(name:string,fn:()=>void)=>void };
export function miniApp() {
  return (window as Window & { Telegram?: { WebApp?: MiniApp } }).Telegram?.WebApp;
}
let pending: Promise<boolean> | undefined;
async function connect() {
  const app = miniApp();
  app?.ready();
  if (!app?.initData) return !!(await supabase.auth.getUser()).data.user;
  const token_hash = await openTelegram({ data: app.initData });
  if (!token_hash) return false;
  const result = await supabase.auth.verifyOtp({ type: "email", token_hash });
  if (result.error) throw Error("Reabra o jogo pelo Telegram.");
  return !!result.data.session;
}
export function connected() {
  return (pending ??= connect().catch(() => {
    throw Error("Não foi possível sincronizar pelo Telegram.");
  }).finally(() => {pending = undefined;}));
}
