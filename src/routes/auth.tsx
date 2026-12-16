import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { LovableMark } from "@lovable.dev/cloud-auth-js/react";
import { lovable } from "@/integrations/lovable/index";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import worldArt from "@/assets/mutant-premium-world.webp.asset.json";

export const Route = createFileRoute("/auth")({
  head: () => ({ meta: [
    { title: "Acessar laboratório • Mutant Garden" },
    { name: "description", content: "Entre para sincronizar sua coleção genética, recursos e campanha de Mutant Garden." },
    { property: "og:title", content: "Acessar laboratório • Mutant Garden" },
    { property: "og:description", content: "Sua coleção genética e seu progresso em um só laboratório." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" },
  ] }),
  component: AuthPage,
});

function GoogleLogo() {
  return <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24"><path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"/><path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"/><path fill="#FBBC05" d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"/><path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"/></svg>;
}

function AuthPage() {
  const navigate = useNavigate();
  const [pending, setPending] = useState<string>();
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [mode, setMode] = useState<"signin" | "signup" | "recovery">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => { if (data.user) navigate({ to: "/incubacao", replace: true }); });
  }, [navigate]);
  async function signIn(provider: "google" | "lovable") {
    setPending(provider); setError("");
    const result = await lovable.auth.signInWithOAuth(provider, { redirect_uri: window.location.origin });
    if (result.error) setError("Não foi possível entrar. Tente novamente.");
    if (!result.redirected && !result.error) await navigate({ to: "/incubacao" });
    setPending(undefined);
  }
  async function submitEmail(event: React.FormEvent) {
    event.preventDefault(); setPending("email"); setError(""); setMessage("");
    if (mode === "recovery") {
      const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${window.location.origin}/reset-password` });
      if (error) setError(error.message); else setMessage("Enviamos um link para redefinir sua senha.");
    } else if (mode === "signup") {
      const { data, error } = await supabase.auth.signUp({ email, password, options: { emailRedirectTo: window.location.origin } });
      if (error) setError(error.message);
      else if (!data.session) setMessage("Confira seu e-mail para confirmar a conta antes de entrar.");
      else await navigate({ to: "/incubacao" });
    } else {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) setError("E-mail ou senha incorretos."); else await navigate({ to: "/incubacao" });
    }
    setPending(undefined);
  }
  return <main className="auth-page" style={{ backgroundImage: `url(${worldArt.url})` }}><section className="auth-capsule" aria-labelledby="auth-title"><div className="auth-seed" aria-hidden="true"><i /><i /><i /></div><small>MUTANT GARDEN · LABORATÓRIO GENÉTICO</small><h1 id="auth-title">Sua coleção merece raízes profundas.</h1><p>Entre para sincronizar espécies, metamorfoses, recompensas e campanha. O treino solo continua disponível na página inicial.</p><div className="auth-actions"><Button type="button" className="google-button" disabled={Boolean(pending)} onClick={() => signIn("google")}><GoogleLogo />{pending === "google" ? "Conectando…" : "Continuar com Google"}</Button><Button type="button" variant="outline" disabled={Boolean(pending)} onClick={() => signIn("lovable")}><LovableMark className="size-[18px]" />{pending === "lovable" ? "Conectando…" : "Continuar com Lovable"}</Button></div><div className="auth-divider"><span>ou use seu e-mail</span></div><form className="email-auth" onSubmit={submitEmail}><label>E-mail<input type="email" autoComplete="email" required value={email} onChange={(event) => setEmail(event.target.value)} /></label>{mode !== "recovery" && <label>Senha<input type="password" autoComplete={mode === "signup" ? "new-password" : "current-password"} required minLength={6} value={password} onChange={(event) => setPassword(event.target.value)} /></label>}<Button type="submit" disabled={Boolean(pending)}>{pending === "email" ? "Aguarde…" : mode === "signup" ? "Criar conta" : mode === "recovery" ? "Enviar link" : "Entrar"}</Button></form><div className="auth-links">{mode === "signin" ? <><button onClick={() => setMode("signup")}>Criar uma conta</button><button onClick={() => setMode("recovery")}>Esqueci minha senha</button></> : <button onClick={() => setMode("signin")}>Já tenho uma conta</button>}</div>{message && <p className="success-message">{message}</p>}{error && <p role="alert" className="form-error">{error}</p>}<a href="/" className="auth-practice">Voltar ao treino solo</a></section></main>;
}
