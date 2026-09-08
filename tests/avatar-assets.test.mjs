import test from "node:test";
import { validateAvatarAssets } from "../scripts/validate-avatar-assets.mjs";
test("135 avatares oficiais preservam integridade, formato, transparência e completude",async()=>{await validateAvatarAssets();});
