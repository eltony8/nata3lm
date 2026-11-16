import "server-only";
import { db } from "@/server/db/client";
import type { CurrentUser } from "@/server/auth/session";
import { listMyPackages } from "@/server/modules/commerce/service/packages.service";
import { getMyWallet, getTopupReceiptUrl, listTopupsForAdmin } from "@/server/modules/commerce/service/wallet.service";

/** Wallet reads (request-time, per user; the services check who may see what). */
export const loadMyWallet = (user: CurrentUser) => getMyWallet(db(), user);
export const loadTopupsForAdmin = (user: CurrentUser, status?: "pending_review" | "approved" | "rejected") =>
  listTopupsForAdmin(db(), user, status);
export const loadTopupReceiptUrl = (user: CurrentUser, topupId: string) => getTopupReceiptUrl(db(), user, topupId);
export const loadMyPackages = (user: CurrentUser) => listMyPackages(db(), user);
