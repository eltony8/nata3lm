import { eq } from "drizzle-orm";
import { orders, products } from "@/server/entities";
import type { Executor } from "./types";

export type OrderRow = typeof orders.$inferSelect;
export type ProductRow = typeof products.$inferSelect;
export type NewOrder = typeof orders.$inferInsert;

/** Orders (a purchase of a product, paid in full or in installments). */
export const ordersRepository = {
  async findWithProduct(db: Executor, orderId: string) {
    const [row] = await db
      .select({ order: orders, product: products })
      .from(orders)
      .innerJoin(products, eq(products.id, orders.productId))
      .where(eq(orders.id, orderId));
    return row ?? null;
  },

  async insert(db: Executor, data: NewOrder) {
    const [row] = await db.insert(orders).values(data).returning({ id: orders.id });
    return row.id;
  },
};
