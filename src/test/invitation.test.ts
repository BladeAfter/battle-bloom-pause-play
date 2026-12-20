import {expect,it} from "vitest";
import {invitation,referralLink} from "@/lib/invitation";
import {invitationFromLaunch} from "@/lib/telegram.server";
it("o link pessoal abre o bot oficial com o mesmo código de indicação",()=>{
 const code="ABC12345",link=referralLink(code);
 expect(link).toBe("https://t.me/mutabloombot?startapp=ref_ABC12345");
 expect(invitation(code,"en")).toContain(link);
 expect(invitationFromLaunch("start_param=ref_ABC12345")).toBe(code);
 expect(invitationFromLaunch("start_param=ref_invalid")).toBeNull();
});