import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import worldArt from "@/assets/mutant-premium-world.webp.asset.json";

export const Route = createFileRoute("/reset-password")({
  head: () => ({ meta: [{ title: "Redefinir senha • Mutant Garden" }, { name: "robots", content: "noindex" }] }),
  component: ResetPasswordPage,
});

function ResetPasswordPage() {
  const navigate = useNavigate();
  const [password, setPassword] = useState("");
  const [ready, setReady] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  useEffect(() => {
    const recovery = new URLSearchParams(window.location.hash.replace(/^#/, "")).get("type") === "recovery";
    setReady(recovery);
    if (!recovery) setError("Abra esta página pelo link de recuperação enviado ao seu e-mail.");
  }, []);
  async function submit(event: React.FormEvent) {
    event.preventDefault(); setError("");
    const { error } = await supabase.auth.updateUser({ password });
    if (error) return setError(error.message);
    setMessage("Senha atualizada. Entrando no laboratório…");
    await navigate({ to: "/incubacao" });
  }
  return <main className="auth-page" style={{ backgroundImage: `url(${worldArt.url})` }}><section className="auth-capsule"><h1>Redefinir senha</h1><p>Escolha uma nova senha para proteger sua coleção.</p><form className="email-auth" onSubmit={submit}><label>Nova senha<input type="password" autoComplete="new-password" minLength={6} required value={password} onChange={(event) => setPassword(event.target.value)} /></label><Button disabled={!ready || Boolean(message)} type="submit">Salvar nova senha</Button></form>{message && <p className="success-message">{message}</p>}{error && <p role="alert" className="form-error">{error}</p>}<a href="/auth" className="auth-practice">Voltar para a entrada</a></section></main>;
}
