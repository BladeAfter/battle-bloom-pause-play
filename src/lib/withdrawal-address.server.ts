import { Address } from "@ton/core";
export function withdrawalAddress(value: string) {
  const address = Address.parse(value);
  if (address.workChain !== 0) throw Error("Invalid wallet");
  if (!Address.isRaw(value) && Address.parseFriendly(value).isTestOnly) throw Error("Mainnet required");
  return address.toString({ bounceable: false, testOnly: false, urlSafe: true });
}
