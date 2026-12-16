import type { ReactNode } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { GeneticState } from "@/lib/genetic";
import lobbyArt from "@/assets/mutant-premium-world.webp.asset.json";
import { PlantPortrait } from "./PlantPortrait";

const avatarSpecies = { brasa: 0, geada: 1, raio: 2, nova: 7 };
const navigation = [
  { to: "/incubacao", label: "Incubação" },
  { to: "/colecao", label: "Coleção" },
  { to: "/metamorfose", label: "Metamorfose" },
  { to: "/cultivo", label: "Cultivo" },
  { to: "/base", label: "Base" },
  { to: "/loja", label: "Loja" },
  { to: "/missoes", label: "Missões" },
  { to: "/ranking", label: "Ranking" },
] as const;

export function GeneticShell({ state, active, children }: { state: GeneticState; active: string; children: ReactNode }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  async function signOut() {
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    await navigate({ to: "/auth", replace: true });
  }
  const profile = state.profile;
  const avatar = avatarSpecies[profile.avatar as keyof typeof avatarSpecies] ?? 0;
  return (
    <main className="genetic-lab">
      <div className="lab-atmosphere" aria-hidden="true" style={{ backgroundImage: `url(${lobbyArt.url})` }}><i /><i /><i /></div>
      <header className="lab-header">
        <Link to="/" className="lab-brand" aria-label="Voltar ao jardim"><span>MG</span><div><b>MUTANT GARDEN</b><small>LABORATÓRIO GENÉTICO</small></div></Link>
        <div className="lab-resources" aria-label="Seus recursos">
          <span><small>BIOMOEDAS</small><b>{profile.biomoedas.toLocaleString("pt-BR")}</b></span>
          <span><small>BIOENERGIA</small><b>{profile.bioenergia.toLocaleString("pt-BR")}</b></span>
          <span><small>SEMENTES</small><b>{profile.geneticSeeds}</b></span>
          <span><small>DNA</small><b>{profile.dnaSamples}</b></span>
          <span><small>NÚCLEOS ALFA</small><b>{profile.alphaCores}</b></span>
        </div>
        <Link to="/perfil" className="lab-profile"><PlantPortrait species={avatar} /><span><b>{profile.nickname}</b><small>Fase {profile.highestStage + 1}</small></span></Link>
      </header>
      <nav className="lab-navigation" aria-label="Laboratório genético">
        {navigation.map((item) => <Link key={item.to} to={item.to} className={active === item.label ? "active" : ""}>{item.label}</Link>)}
        {state.isAdmin && <Link to="/admin" className={active === "Admin" ? "active" : ""}>Admin</Link>}
        <button onClick={signOut}>Sair</button>
      </nav>
      <div className="lab-content">{children}</div>
      <footer className="lab-footer"><span>Ciclo genético</span> Incubar → fortalecer → defender → derrotar Alfa → cultivar</footer>
    </main>
  );
}
