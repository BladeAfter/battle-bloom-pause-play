/** @jsxImportSource ../../../.lovable/imports/mutant-garden/localized */
import {LyraHelp} from "../LyraHelp";
import { ChevronLeft } from "lucide-react";
import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import type { GeneticState } from "@/lib/genetic";
import { locale, t } from "../../../.lovable/imports/mutant-garden/language";
import "./canopy.css";
import { PlantPortrait } from "./PlantPortrait";

const avatarSpecies = { brasa: 0, geada: 1, raio: 2, nova: 7 };
const navigation = [
  ["/colecao", "Coleção", "garden-friends"],
  ["/metamorfose", "Metamorfose", "garden-lab"],
  ["/cultivo", "Cultivo", "garden-green"],
  ["/base", "Base", "base"],
  ["/loja", "Loja", "garden-store"],
  ["/missoes", "Missões", "garden-missions"],
  ["/ranking", "Ranking", "mission-3"],
  ["/", "Jardim", "garden-campaign"],
] as const;

export function GeneticShell({
  state,
  active,
  children,
}: {
  state: GeneticState;
  active: string;
  children: ReactNode;
}) {
  const profile = state.profile;
  const avatar = avatarSpecies[profile.avatar as keyof typeof avatarSpecies] ?? 0;
  const resources = [
    ["BIOMOEDAS", profile.biomoedas, "coins"],
    ["BIOENERGIA", profile.bioenergia, "energy"],
    ["SEMENTES", profile.geneticSeeds, "seed"],
    ["DNA", profile.dnaSamples, "dna"],
    ["NÚCLEOS ALFA", profile.alphaCores, "core"],
  ] as const;
  return (
    <main className="genetic-lab canopy">
      {active==="Metamorfose"?<LyraHelp key="evolution" topic="evolution"/>:active==="Coleção"?<LyraHelp key="resources" topic="resources"/>:null}
      <div className="lab-atmosphere" aria-hidden="true">
        <i />
        <i />
        <i />
      </div>
      <header className="canopyTop">
        <Link to="/" className="canopyHome" aria-label={t("Voltar ao jardim")}>
          <span aria-hidden="true"><ChevronLeft size={26} strokeWidth={3} /></span>
          <img className="canopyLogo" src="/bloom/mutabloom.webp" alt="Muta Bloom" />
        </Link>
        <div className="harvest" aria-label="Seus recursos">
          {resources.map(([label, n, icon]) => (
            <span key={icon} data-resource={icon} title={t(label) + " · " + n.toLocaleString(locale())}>
              <i className={icon} aria-hidden="true" />
              <b>
                <small>{label}</small>
                {n.toLocaleString(locale(), { notation: n >= 100000 ? "compact" : "standard" })}
              </b>
            </span>
          ))}
        </div>
        <Link to="/perfil" className="gardenIdentity">
          <PlantPortrait species={avatar} />
          <span>
            <b translate="no">{profile.nickname}</b>
            <small>Fase {profile.highestStage + 1}</small>
          </span>
        </Link>
      </header>
      <nav className="canopyPaths" aria-label="Laboratório genético">
        {navigation.map(([to, label, art]) => (
          <Link key={to} to={to} className={active === label ? "lit" : ""}>
            {art === "base" ? (
              <i className="homeArt" />
            ) : (
              <img alt="" src={"/bloom/" + art + ".webp"} />
            )}
            <span>{label}</span>
          </Link>
        ))}
        {state.isAdmin && (
          <Link to="/admin" className={active === "Admin" ? "lit" : ""}>
            <img alt="" src="/bloom/mission-2.webp" />
            Admin
          </Link>
        )}
      </nav>
      <div className="lab-content">{children}</div>
    </main>
  );
}
