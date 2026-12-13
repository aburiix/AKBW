import { syncCustomerByOrder, syncCustomerToSheet } from "../services/sheetsSync.service.js";
import { notifyOrderState } from "../services/customerTg.service.js";
import { stockRows } from "../services/stock.service.js";
import { checkOrder } from "../utils/stock.util.js";
import { escapeHtml } from "../utils/html.util.js";
import { FulfillmentType, OrderState, ShipmentState } from "../generated/prisma/client/index.js";
import { type Request, type Response, type NextFunction } from "express";
import type { GroupedItems, IOrderItem } from "../types/order.types.js";
import axios, { isAxiosError } from "axios";
import { computeOrderTotal } from "../utils/orderTotal.util.js";
import { prisma } from "../db/client.js";
import { addFactoryNotification, sendToFactoryTelegram } from "../services/hstBot.service.js";
import { stripSourcePrice, toPublicProduct } from "../utils/productText.util.js";

async function notifyFactoryWorkers(shipmentId: number, factoryId: number | null) {
  if (!factoryId) return;

  try {
    // Telegram ulanmagan bo'lsa ham kabinetga xabar tushadi (pastda)
    const shipment = await prisma.shipment.findUnique({
      where: { id: Number(shipmentId) },
      select: {
        id: true,
        order: { select: { id: true, user: { select: { name: true, lastName: true, phone: true } } } },
        orderItems: {
          select: {
            productId: true,
            quantity: true,
            product: { select: { price: true, translations: { select: { name: true }, take: 1 } } },
          },
        },
      },
    });
    if (!shipment) return;

    const user = shipment.order.user;
    const total = shipment.orderItems.reduce((acc, item) => acc + item.product.price * item.quantity, 0);
    let message = `🆕 Yangi buyurtma!\n\n`;
    message += `Buyurtma raqami: #${shipment.order.id}\n`;
    message += `Mijoz: ${escapeHtml(user.name)} ${escapeHtml(user.lastName)}\n`;
    message += `Telefon: ${user.phone}\n`;
    message += `Umumiy summa: ${total} so'm\n\n`;
    message += `Mahsulotlar:\n`;
    shipment.orderItems.forEach((item, idx) => {
      const productName = item.product.translations[0]?.name || `Mahsulot ${item.productId}`;
      message += `${idx + 1}. ${escapeHtml(productName)} - ${item.quantity} ta\n`;
    });

    // HST kabinetidagi qo'ng'iroqcha
    await addFactoryNotification(factoryId, {
      type: "NEW_ORDER",
      title: `Yangi buyurtma #${shipment.order.id}`,
      body: `${shipment.orderItems.length} ta mahsulot · ${total.toLocaleString("ru-RU")} söm`,
      link: "/orders",
    });

    // HST bot: barcha ulangan Telegram'larga parallel, 8 s timeout bilan
    await sendToFactoryTelegram(
      factoryId,
      message,
      {
        inline_keyboard: [
          [
            { text: "Yuborishga tayyor", callback_data: `ready_to_bts_${shipment.id}` },
            { text: "❌ Rad etildi", callback_data: `cancel_${shipment.id}` },
          ],
        ],
      },
      "HTML",
    );
  } catch (error) {
    console.error("Error notifying factory workers:", error);
  }
}

async function notifyAdminSelf(shipmentId: number) {
  try {
    const shipment = await prisma.shipment.findUnique({
      where: {
        id: Number(shipmentId),
      },
      include: {
        order: {
          include: {
            user: true,
          }
        },
        orderItems: {
          include: {
            product: {
              include: {
                translations: true,
              }
            },
          }
        },
      }
    })

    console.log("Self shipment created:", shipment);

    if (!shipment) return;

    // Log self shipment for admin visibility
    console.log(`🆕 Self shipment created for order #${shipment.order.id}`);
    console.log(`Shipment ID: ${shipment.id}`);
    console.log(`Items: ${shipment.orderItems.length}`);
    console.log(`Total: ${shipment.orderItems.reduce((acc, item) => acc + item.product.price * item.quantity, 0)} so'm`);

    // TODO: Implement admin notification system when User model has tg_id or separate admin notification table
  } catch (error) {
    console.error("Error logging self shipment:", error);
  }
}

async function createShipmentsAfterPayment(orderId: number) {
  syncCustomerByOrder(orderId);
  try {
    const order = await prisma.orders.findUnique({
      where: { id: orderId },
      include: {
        orderItems: {
          include: {
            product: true,
          },
        },
        address: true,
      },
    });

    if (!order) {
      console.error("Order not found for shipment creation");
      return;
    }

    // Check if shipments already exist for this order
    const existingShipments = await prisma.shipment.findMany({
      where: { orderId },
    });

    if (existingShipments.length > 0) {
      console.log(`Shipments already exist for order ${orderId}, skipping creation`);
      return;
    }
    // birinçi marta to'langanda — mijozga Telegram xabari (bog'langan bo'lsa)
    void notifyOrderState(orderId, "PAID");

    // Group order items by factory/self
    const grouped = new Map<string, any>();

    for (const orderItem of order.orderItems) {
      const product = orderItem.product;
      let shipmentKey: string = '';

      if (product.type === FulfillmentType.FACTORY && product.factory_id) {
        shipmentKey = product.factory_id.toString();
      } else {
        shipmentKey = FulfillmentType.SELF;
      }

      if (!grouped.has(shipmentKey)) {
        const groupedItem: any = {
          shipmentKey,
          type: product.type,
          items: [],
        };
        if (product.factory_id) {
          groupedItem.factoryId = product.factory_id;
        }
        grouped.set(shipmentKey, groupedItem);
      }

      grouped.get(shipmentKey)!.items.push(orderItem);
    }

    const factoryShipmentsToNotify: { shipmentId: number; factoryId: number }[] = [];

    // Create shipments
    for (const [, group] of grouped) {
      let shipment;

      if (group.type === FulfillmentType.FACTORY) {
        const factory = await prisma.factories.findUnique({
          where: { id: group.factoryId! },
        });

        if (!factory) {
          console.error(`Factory not found for factoryId ${group.factoryId}`);
          continue;
        }

        shipment = await prisma.shipment.create({
          data: {
            orderId: order.id,
            factoryId: factory.id,
            type: FulfillmentType.FACTORY,
            state: ShipmentState.PENDING,
            sender_city_code: factory.bts_city_code,
            sender_region_code: factory.bts_region_code,
            sender_branch_code: factory.bts_branch_code,
            receiver_city_code: order.address.city_code,
            receiver_region_code: "01",
            receiver_branch_code: order.address.branch_code,
            receiver_address: order.address.address,
          },
        });

        factoryShipmentsToNotify.push({ shipmentId: shipment.id, factoryId: factory.id });
      } else {
        shipment = await prisma.shipment.create({
          data: {
            orderId: order.id,
            type: FulfillmentType.SELF,
            state: ShipmentState.PENDING,
            sender_city_code: "0102",
            sender_branch_code: "0136",
            sender_region_code: "01",
            receiver_city_code: order.address.city_code,
            receiver_region_code: "01",
            receiver_branch_code: order.address.branch_code,
            receiver_address: order.address.address,
          },
        });

        // Notify admin for self shipments
        await notifyAdminSelf(shipment.id);
      }

      // Link order items to shipment
      for (const orderItem of group.items) {
        await prisma.orderItem.update({
          where: { id: orderItem.id },
          data: { shipmentId: shipment.id },
        });
      }
    }

    // Brendlarga xabar — fonda: to'lov tizimi (Payme/Click/Paynet) javobi Telegram'ni kutmaydi
    void Promise.allSettled(
      factoryShipmentsToNotify.map(({ shipmentId, factoryId }) => notifyFactoryWorkers(shipmentId, factoryId)),
    );
    void notifySoldOut(order.orderItems.map((oi) => oi.productId));

    console.log(`Shipments created and notifications sent for order ${orderId}`);
  } catch (error) {
    console.error("Error creating shipments after payment:", error);
  }
}

/** To'lovdan keyin: qaysidir variant tugagan bo'lsa — brendga kabinet + HST bot xabari */
async function notifySoldOut(productIds: number[]) {
  try {
    const ids = [...new Set(productIds)];
    const stock = await stockRows(ids);
    const products = await prisma.products.findMany({
      where: { id: { in: ids }, factory_id: { not: null } },
      select: {
        id: true,
        factory_id: true,
        translations: { where: { lang: "uz" }, select: { name: true } },
        sizes: { select: { id: true, translations: { where: { lang: "uz" }, select: { name: true } } } },
        colors: { select: { id: true, translations: { where: { lang: "uz" }, select: { name: true } } } },
      },
    });
    for (const p of products) {
      const empty = (stock.get(p.id) ?? []).filter((r) => r.quantity - r.sold <= 0);
      if (!empty.length || !p.factory_id) continue;
      const label = (r: { sizeId: number | null; colorId: number | null }) =>
        [p.sizes.find((s) => s.id === r.sizeId)?.translations[0]?.name, p.colors.find((c) => c.id === r.colorId)?.translations[0]?.name]
          .filter(Boolean)
          .join(" / ") || "—";
      const name = p.translations[0]?.name ?? `#${p.id}`;
      const body = `«${name}»: ${empty.map(label).join(", ")} — qoldiq 0. Yangi tovar bölsa, kabinetda qoldiqni yangilang.`;
      await addFactoryNotification(p.factory_id, { type: "STOCK", title: "Mahsulot tugadi", body, link: `/products/${p.id}` });
      await sendToFactoryTelegram(p.factory_id, `📦 Mahsulot tugadi\n${body}`);
    }
  } catch (e: any) {
    console.error("Qoldiq xabari:", e?.message);
  }
}

export { createShipmentsAfterPayment };

export const reviewOrder = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const user_id = req.user;

    const {
      items,
      coupon_id,
      coupon_code,
      selectedBranch
    } = req.body;

    const user = await prisma.user.findUnique({
      where: { id: user_id },
    });

    if (!user) {
      return res.status(404).json({
        message: "User not found",
        ok: false,
      });
    }

    // Promokod: id yoki kod bo'yicha topiladi; muddati o'tgan/yo'q bo'lsa — buyurtma rad etiladi
    let coupon: { id: number; discount: number } | null = null;
    if (coupon_id || coupon_code) {
      const found = coupon_id
        ? await prisma.coupons.findUnique({ where: { id: Number(coupon_id) } })
        : await prisma.coupons.findUnique({ where: { code: String(coupon_code) } });
      if (!found || found.expiry.getTime() < Date.now()) {
        return res.status(400).json({ ok: false, message: "Promokod topilmadi yoki muddati tugagan" });
      }
      coupon = { id: found.id, discount: found.discount };
    }

    const productIds = items.map((i: IOrderItem) => i.productId);
    // qoralama (tekshirilmagan) mahsulotga buyurtma berilmaydi
    const products = await prisma.products.findMany({
      where: { id: { in: productIds }, status: "PUBLISHED" },
    });

    // Qoldiq: sotuvchi kiritgan son − sotilgani; yetmasa buyurtma rad etiladi
    const stock = await stockRows(products.map((p) => p.id));
    const stockErrors = checkOrder(
      items.map((i: IOrderItem) => ({ productId: i.productId, sizeId: i.sizeId ?? null, colorId: i.colorId ?? null, quantity: Number(i.quantity) || 1 })),
      stock,
      (pid) => `#${pid}`,
    );
    if (stockErrors.length) {
      const names = await prisma.productTranslations.findMany({
        where: { productId: { in: products.map((p) => p.id) }, lang: "uz" },
        select: { productId: true, name: true },
      });
      const nameMap = new Map(names.map((n) => [`#${n.productId}`, n.name]));
      return res.status(409).json({
        ok: false,
        code: "OUT_OF_STOCK",
        message: stockErrors.map((e) => e.replace(/#\d+/, (m) => nameMap.get(m) ?? m)).join("; "),
      });
    }

    let grouped = new Map<string, GroupedItems>();

    for (const item of items) {
      const product = products.find(p => p.id === item.productId);

      if (!product) {
        return res.status(400).json({ ok: false, message: `Mahsulot topilmadi: ${item.productId}` });
      }

      let shipmentKey: string = '';

      if (product.type === FulfillmentType.FACTORY && product.factory_id) {
        shipmentKey = product.factory_id.toString();
      } else {
        shipmentKey = FulfillmentType.SELF;
      }

      if (!grouped.has(shipmentKey)) {
        const groupedItem: GroupedItems = {
          shipmentKey,
          type: product.type,
          items: [],
        };
        if (product.factory_id) {
          groupedItem.factoryId = product.factory_id;
        }
        grouped.set(shipmentKey, groupedItem);
      };

      grouped.get(shipmentKey)!.items.push({
        item,
        product,
      });
    };

    // Summa: mahsulot chegirmasi (discount %) va promokod hisobga olinadi — mijoz saytda/ilovada ko'rgan narx
    const total_price = computeOrderTotal(items, products, coupon?.discount ?? 0);

    const address = await prisma.adresses.create({
      data: {
        user_id: user_id,
        address: selectedBranch.address,
        city_code: selectedBranch.cityCode,
        branch_code: selectedBranch.code,
      },
    });

    const order = await prisma.orders.create({
      data: {
        user_id: user_id,
        total_price: total_price,
        addressId: address.id,
        coupon_id: coupon?.id ?? null,
      },
    });
    syncCustomerToSheet(user_id);

    // Create order items without shipments (shipments will be created after payment)
    for (const [, group] of grouped) {
      for (const entry of group.items) {
        await prisma.orderItem.create({
          data: {
            orderId: order.id,
            productId: entry.product.id!,
            quantity: entry.item.quantity,
            colorId: entry.item.colorId,
            sizeId: entry.item.sizeId,
            price: entry.product.price,
            actual_product_link: entry.product.actual_product_link ?? "",
          },
        });
      }
    }

    return res.status(200).json({
      message: "Order created successfully",
      order,
    });
  } catch (error) {
    next(error);
  }
};

export const getOrders = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const user_id = req.user;
    const orders = await prisma.orders.findMany({
      where: { user_id },
      orderBy: { createdAt: "desc" },
      include: {
        user: {
          select: {
            name: true,
            lastName: true,
            phone: true,
          },
        },
        coupon: {
          select: {
            id: true,
            code: true,
            discount: true,
          },
        },
        shipments: {
          include: {
            factory: {
              select: {
                name: true,
              },
            },
          },
        },
        orderItems: {
          include: {
            product: {
              include: {
                translations: true,
              },
            },
            size: {
              include: {
                translations: true,
              },
            },
            color: {
              include: {
                translations: true,
              },
            },
            shipment: true,
          },
        },
      },
    });

    for (const order of orders) {
      if (order.state === OrderState.PAID && (!order.shipments || order.shipments.length === 0)) {
        await createShipmentsAfterPayment(order.id);
      }
    }

    const updatedOrders = await prisma.orders.findMany({
      where: { user_id },
      orderBy: { createdAt: "desc" },
      include: {
        user: {
          select: {
            name: true,
            lastName: true,
            phone: true,
          },
        },
        coupon: {
          select: {
            id: true,
            code: true,
            discount: true,
          },
        },
        shipments: {
          include: {
            factory: {
              select: {
                name: true,
              },
            },
          },
        },
        orderItems: {
          include: {
            product: {
              include: {
                translations: true,
              },
            },
            size: {
              include: {
                translations: true,
              },
            },
            color: {
              include: {
                translations: true,
              },
            },
            shipment: true,
          },
        },
      },
    });

    // mijozga yetkazib beruvchi havolasi, manba narxi (¥) ko'rsatilmaydi
    const data = updatedOrders.map((order) => ({
      ...order,
      orderItems: order.orderItems.map(({ actual_product_link: _link, ...item }) => ({
        ...item,
        product: item.product
          ? {
              ...toPublicProduct(item.product),
              translations: item.product.translations.map((t) => ({
                ...t,
                description: stripSourcePrice(t.description),
              })),
            }
          : item.product,
      })),
    }));

    res.status(200).json({
      data,
      ok: true,
    });
  } catch (error) {
    next(error);
  }
};

export const updateOrderStatus = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const { id } = req.params;
    const { state } = req.body;

    const order = await prisma.orders.update({
      where: { id: Number(id) },
      data: { state },
    });
    syncCustomerToSheet(order.user_id);
    if (state === OrderState.CANCELLED) void notifyOrderState(order.id, "CANCELLED");

    if (state === OrderState.PAID) {
      await createShipmentsAfterPayment(order.id);
    }

    res.status(200).json({
      message: "Order status updated successfully",
      data: order,
      ok: true,
    });
  } catch (error) {
    console.log("updating order status error: ", error);
    if (isAxiosError(error)) {
      console.log("Axios update order status error response data: ", error.response?.data);
      console.log("Axios update order status error request data: ", error.request?.data);
    }
    next(error);
  }
};

export const getAllOrders = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  const user_id = req.user;
  
  try {
    const orders = await prisma.orders.findMany({
      where: {
        user_id: user_id,
      },
      orderBy: { createdAt: "desc" },
      include: {
        user: {
          select: {
            name: true,
            lastName: true,
            phone: true,
          },
        },
        coupon: {
          select: {
            id: true,
            code: true,
            discount: true,
          },
        },
        orderItems: {
          include: {
            product: {
              include: {
                translations: true,
              },
            },
            size: {
              include: {
                translations: true,
              },
            },
            color: {
              include: {
                translations: true,
              },
            },
          },
        },
      },
    });

    res.status(200).json({
      data: orders,
      ok: true,
    });
  } catch (error) {
    next(error);
  }
};

export const getAllOrderAdmins = async (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  try {
    const orders = await prisma.orders.findMany({
      orderBy: { createdAt: "desc" },
      include: {
        user: {
          select: {
            name: true,
            lastName: true,
            phone: true,
          },
        },
        coupon: {
          select: {
            id: true,
            code: true,
            discount: true,
          },
        },
        orderItems: {
          include: {
            product: {
              include: {
                translations: true,
              },
            },
            size: {
              include: {
                translations: true,
              },
            },
            color: {
              include: {
                translations: true,
              },
            },
          },
        },
      },
    });

    res.status(200).json({
      data: orders,
      ok: true,
    });
  } catch (error) {
    next(error);
  }
};

export const getOrderStatus = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const orderStatuses = Object.values(OrderState);
    res.status(200).json({
      data: orderStatuses,
      ok: true,
    });
  } catch (error) {
    next(error);
  }
}