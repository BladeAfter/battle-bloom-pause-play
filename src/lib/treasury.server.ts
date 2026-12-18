import { Address } from "@ton/core";

// Public reference. A matching server policy is also required to create test orders.
export function treasuryReference(raw = process.env["MUTANT_HOT_WALLET_REFERENCE"]) {
  if (!raw?.trim()) return null;
  try {
    const { address, isTestOnly, isBounceable } = Address.parseFriendly(raw.trim());
    return address.toString({ testOnly: isTestOnly, bounceable: isBounceable });
  } catch {
    return null;
  }
}

// The network is fixed by the server environment and the signed TON Connect request.
// The configured address alone does not activate a payment rail.
export function nativeTreasury(){
 if(process.env["MUTANT_FINANCE_ENV"]!=="isolated-testnet")return null;
 const raw=process.env["MUTANT_TESTNET_TREASURY"]?.trim()||treasuryReference();
 if(!raw)return null;
 const address=Address.parse(raw);
 if(address.workChain!==0)throw Error("Invalid treasury");
 return {raw:address.toRawString(),destination:address.toString({testOnly:true,bounceable:false})}
}
