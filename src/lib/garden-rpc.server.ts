export async function gardenRpc<T>(key: string, args: Record<string, unknown>) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const rpc = supabaseAdmin.rpc.bind(supabaseAdmin) as unknown as (
    key: string,
    args: Record<string, unknown>,
  ) => Promise<{ data: T; error: { code?: string } | null }>;
  const { data, error } = await rpc(key, args);
  if (error) throw Error("Operation unavailable", { cause: error.code });
  return data;
}
export const testnet = () => process.env["MUTANT_FINANCE_ENV"] === "isolated-testnet";
export const scoring = () => testnet() && process.env["MUTANT_REWARDS_ENABLED"] === "true";
