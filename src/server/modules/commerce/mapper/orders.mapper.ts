import type { OrderPaymentDto } from "@/server/modules/commerce/dto/orders.dto";
import type { ordersRepository } from "@/server/modules/commerce/repository/orders.repository";

type R<F extends (...a: never[]) => unknown> = Awaited<ReturnType<F>>;
type OrderWithProduct = R<typeof ordersRepository.ordersOf>[number];
type DueRow = R<typeof ordersRepository.duesOf>[number];
type PaymentRow = R<typeof ordersRepository.paymentsOf>[number];

/** Orders + dues + payments → "My orders" (only the payment fields a student needs). */
export const ordersMapper = {
  toMyOrders(rows: OrderWithProduct[], dues: DueRow[], pays: PaymentRow[]) {
    return rows.map(({ order, product }) => ({
      ...order,
      product: { id: product.id, titleAr: product.titleAr, titleEn: product.titleEn, type: product.type },
      dues: dues.filter((d) => d.orderId === order.id),
      payments: pays
        .filter((p) => p.orderId === order.id)
        .map((p): OrderPaymentDto => ({
          id: p.id,
          amount: p.amount,
          status: p.status,
          provider: p.provider,
          rejectReason: p.rejectReason,
          createdAt: p.createdAt,
        })),
    }));
  },
};
