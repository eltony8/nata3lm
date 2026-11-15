import "server-only";
import { db } from "@/server/db/client";
import { resolveRefCode as resolve } from "@/server/modules/commerce/service/discounts.service";

/** /r/<code> links: is the code a marketer code ("m"), a referral code ("r"), or unknown (null)? */
export const resolveRefCode = (code: string) => resolve(db(), code);
