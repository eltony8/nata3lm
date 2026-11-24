import "server-only";
import { moyasarAvailable, paymobAvailable } from "@/server/modules/commerce/service/gateway.service";
import { cacheLife, cacheTag } from "next/cache";
import { db } from "@/server/db/client";
import type { CurrentUser } from "@/server/auth/session";
import { getSignedReceiptUrl } from "@/server/modules/commerce/service/receipts.service";
import { listBatches } from "@/server/modules/commerce/service/activation-codes.service";
import { listMyOrders, listPaymentsForReview, quote } from "@/server/modules/commerce/service/orders.service";
import {
  listProductsForAdmin,
  listProductsForCourse,
  loadProduct as loadProductService,
} from "@/server/modules/commerce/service/products.service";
import { getAllSettings, getSetting } from "@/server/modules/settings/service/settings.service";
import { CATALOG_TAG } from "@/server/modules/catalog/controller/catalog.queries";

/** Products shown on a public course page. Cached with the catalog (prices change through actions). */
export async function loadCourseProducts(courseId: string) {
  "use cache";
  cacheTag(CATALOG_TAG);
  cacheLife("hours");
  return listProductsForCourse(db(), courseId);
}

/** Checkout preview: authoritative server quote for a plan (request-time, never cached). */
export async function loadQuote(productId: string, plan: "full" | "installments") {
  return quote(db(), productId, plan);
}

export async function loadProduct(productId: string) {
  return loadProductService(db(), productId);
}

export async function loadBankDetails() {
  return getSetting(db(), "bank_details");
}

export async function loadMyOrders(user: CurrentUser) {
  return listMyOrders(db(), user);
}

export async function loadPaymentsInbox(user: CurrentUser, status?: "pending_review" | "approved" | "rejected") {
  return listPaymentsForReview(db(), user, status);
}

export async function loadReceiptUrl(user: CurrentUser, paymentId: string) {
  return getSignedReceiptUrl(db(), user, paymentId);
}

export async function loadAdminProducts(user: CurrentUser) {
  return listProductsForAdmin(db(), user);
}

export async function loadCodeBatches(user: CurrentUser) {
  return listBatches(db(), user);
}

export async function loadSettings() {
  return getAllSettings(db());
}

/** Is card payment through Paymob configured (keys and integration ids set)? */
export const loadPaymobAvailable = () => paymobAvailable();

/** Is card/apple-pay payment through Moyasar configured? */
export const loadMoyasarAvailable = () => moyasarAvailable();
