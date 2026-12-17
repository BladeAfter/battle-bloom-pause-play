import { Address } from "@ton/core";

// Display only. Never use this value to authorize or route a payment.
export function treasuryReference(raw = process.env["MUTANT_HOT_WALLET_REFERENCE"]) {
  if (!raw?.trim()) return null;
  try {
    const { address, isTestOnly, isBounceable } = Address.parseFriendly(raw.trim());
    return address.toString({ testOnly: isTestOnly, bounceable: isBounceable });
  } catch {
    return null;
  }
}
