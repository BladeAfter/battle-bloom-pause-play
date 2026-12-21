<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `get_connector_setup_url` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Imported game
- Serve the supplied standalone Mutant Garden runtime in `public/mutant-garden.html` through the home page iframe, isolating its canvas, React runtime and global CSS from TanStack SSR.
- Keep the extracted editable source in `.lovable/imports/mutant-garden`; use the asset pointers in `src/assets` when regenerating its illustrations instead of embedding media bytes.
- Keep campaign rules in `stages.ts`, genetic calculations in `genetics.ts` and deterministic combat in `game.ts`; server victory verification imports the same pure simulation as the standalone client.
- Regenerate the standalone runtime by running `bun build.mjs` from `.lovable/imports/mutant-garden`; it writes `public/mutant-garden.html` and resolves the CDN asset pointers.
- On localhost only, `/mutant-garden.html?debug` exposes `window.__game.state`, `spawn(kind, x, y)` and `sim(seconds)` for deterministic browser checks of the imported game.
- Keep online room controls unavailable until a compatible authenticated game server is configured; the imported Node WebSocket server must not run as a public unauthenticated test service.
- Keep account-facing genetic screens in `src/components/genetic` and server mutations in `src/lib/genetic.functions.ts`; every resource change must call its privileged SQL operation so client-supplied balances are never trusted.
- Keep base HP, resistance and automatic-defense calculations in `base.ts`; pass the saved base level into both the standalone battle and server replay so verified matches use identical rules.
- Keep species anatomy and motion in `plant-anatomy.ts` and shared solids in `plant-geometries.ts`; the standalone renderer, silhouette atlas and GLB exporter must use those same definitions. Run `bun export-plants.ts` to regenerate the 22 skinned GLBs under `/tmp/mutant-plant-models`, publish changed models as asset pointers, and keep their URLs mapped in `src/lib/plant-models.ts`.
- Keep the Policial de Choque's authored anatomy, materials and weighted poses in `riot-zombie.ts`; its frontal shield, side/Acid vulnerabilities and persistent fall must remain deterministic in `game.ts` so client and server replays agree.
- Expose only the six explicitly allowlisted player-facing rows in `game_config`; keep incubation internals and every future configuration unreadable through client table access unless deliberately reviewed and added to the policy.

- Account-owned game state uses Cloud RPC operations; game-save.ts validates non-economic preferences only. Never import device balances directly or allow browser calls to result-crediting RPCs; verified replay commits use service-role-only operations. Why: one authoritative account balance across devices.
- Keep approved TON deposit values and the pure receipt matcher in `src/lib/ton-payments.ts` and network lookups in `ton-payments.server.ts`; credit AV only through the `ton_finance` settle operation after a finalized mainnet transfer carrying the order comment. Why: the browser's wallet approval is never proof of payment.

- Keep referral codes and first-registration attribution in protected Cloud RPC operations; sharing must use the Telegram connector, never a raw bot token. Why: one permanent authenticated referral identity without exposing bot credentials.
- Keep deposit-based EP plans and verified-win credits in server/deposit-rewards.sql; only confirmed TON deposit events create plans and only protected match inserts release EP. Why: administrative AV grants and browser-supplied rewards are not deposits or proof of victory.
