import "server-only";
import { db } from "@/server/db/client";
import { handleMoyasarWebhook as handle } from "@/server/modules/commerce/service/gateway.service";

/** Route-handler controllers (app/api): called by `route.ts` files, never exposed as server actions. */
export const handleMoyasarWebhook = (body: unknown) => handle(db(), body);
