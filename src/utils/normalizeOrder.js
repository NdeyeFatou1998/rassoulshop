import { computeOrderTotal, getOrderItemUnitPrice } from "./pricing";
import { normalizeVariants } from "./cartLine";

/**
 * Normalise une commande API (snake_case) pour l'admin UI
 */
export function normalizeOrder(raw) {
  let items = raw.items;
  if (typeof items === "string") {
    try {
      items = JSON.parse(items);
    } catch {
      items = [];
    }
  }
  if (!Array.isArray(items)) items = [];

  items = items.map((item) => {
    const quantity = Math.max(1, Number(item.quantity) || 1);
    const unitPrice = getOrderItemUnitPrice(item);
    const personalization = item.personalization?.trim() || null;
    const boxOptions = item.box_options?.trim() || null;
    const variants = normalizeVariants(item.variants);
    return {
      ...item,
      id: item.id ?? item.productId ?? null,
      title: item.title || item.name || `Produit #${item.id || item.productId || "?"}`,
      image: item.image || item.productImage || item.img || null,
      price: unitPrice,
      quantity,
      ...(personalization ? { personalization } : {}),
      ...(boxOptions ? { box_options: boxOptions } : {}),
      ...(variants.length ? { variants } : {}),
    };
  });

  const computedItems = computeOrderTotal(items);
  const deliveryPrice = Number(raw.delivery_price ?? raw.deliveryPrice) || 0;
  const computedTotal = computedItems + deliveryPrice;
  const total =
    computedTotal > 0
      ? computedTotal
      : Number(raw.total) || 0;

  const firstName = (raw.customer_first_name || raw.customerFirstName || "").trim();
  const lastName = (raw.customer_last_name || raw.customerLastName || "").trim();
  const fullName =
    raw.customerName?.trim() || `${firstName} ${lastName}`.trim() || "Client";

  return {
    ...raw,
    id: raw.id,
    order_reference: raw.order_reference || raw.reference || null,
    reference:
      raw.order_reference ||
      raw.reference ||
      `CMD-${String(raw.id).padStart(5, "0")}`,
    customerFirstName: firstName,
    customerLastName: lastName,
    customerName: fullName,
    customerPhone: raw.customer_phone || raw.customerPhone || "",
    customerEmail: raw.customer_email || raw.customerEmail || "",
    deliveryAddress: raw.delivery_address || raw.deliveryAddress || "",
    payment_method: raw.payment_method || raw.paymentMethod || "cash_on_delivery",
    payment_status: raw.payment_status || raw.paymentStatus || "",
    createdAt: raw.created_at || raw.createdAt,
    items,
    deliveryPrice,
    delivery_price: deliveryPrice,
    total,
  };
}
