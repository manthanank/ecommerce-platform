import { NextResponse } from "next/server";
import { Order, MOCK_ORDERS } from "@/lib/data";
import { prisma, isDatabaseConfigured } from "@/lib/prisma";

function generateDynamicOrders(): Order[] {
  const now = new Date();
  const relDate = (daysAgo: number) => {
    const d = new Date(now.getTime() - daysAgo * 24 * 60 * 60 * 1000);
    return d.toISOString().split("T")[0];
  };

  return MOCK_ORDERS.map((ord, idx) => ({
    ...ord,
    date: relDate(idx * 2 + 1),
  }));
}

let serverOrders: Order[] = generateDynamicOrders();

function mapDbOrderStatus(status: string): Order["status"] {
  const upper = status.toUpperCase();
  if (upper === "PROCESSING") return "Processing";
  if (upper === "SHIPPED") return "Shipped";
  if (upper === "DELIVERED") return "Delivered";
  return "Confirmed";
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const status = searchParams.get("status");
  const email = searchParams.get("email");

  let orders = [...serverOrders];

  if (isDatabaseConfigured()) {
    try {
      const dbOrders = await prisma.order.findMany({
        include: { items: { include: { product: true } } },
        orderBy: { createdAt: "desc" },
      });
      if (dbOrders && dbOrders.length > 0) {
        orders = dbOrders.map((o) => ({
          id: o.id,
          orderNumber: o.orderNumber,
          date: o.createdAt.toISOString().split("T")[0],
          customerName: o.customerName,
          customerEmail: o.customerEmail,
          shippingAddress: o.shippingAddress,
          status: mapDbOrderStatus(o.status),
          trackingNumber: o.stripeSessionId || `APX-TRK-${o.id.slice(0, 8).toUpperCase()}`,
          carrier: "FedEx International Priority",
          subtotal: Math.max(0, o.totalAmount + o.discountAmount - o.shippingFee),
          discount: o.discountAmount,
          shipping: o.shippingFee,
          total: o.totalAmount,
          items: o.items.map((item) => ({
            productId: item.productId,
            name: item.product?.name || "Apex Hardware",
            price: item.unitPrice,
            quantity: item.quantity,
            image:
              item.product?.images?.[0] ||
              "https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=800&q=80",
          })),
        }));
      }
    } catch (dbErr) {
      console.warn("[Orders API] Database query error, using in-memory:", (dbErr as Error).message);
    }
  }

  let filtered = [...orders];

  if (status && status !== "All") {
    filtered = filtered.filter((o) => o.status.toLowerCase() === status.toLowerCase());
  }

  if (email) {
    filtered = filtered.filter((o) => o.customerEmail.toLowerCase() === email.toLowerCase());
  }

  return NextResponse.json({
    success: true,
    count: filtered.length,
    orders: filtered,
    syncedAt: new Date().toISOString(),
  });
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    if (!Array.isArray(body.items) || body.items.length === 0) {
      return NextResponse.json({ error: "Order items are required" }, { status: 400 });
    }

    const token = crypto.randomUUID().replace(/-/g, "").slice(0, 9).toUpperCase();
    const newOrder: Order = {
      id: body.id || `ord-${crypto.randomUUID().slice(0, 8)}`,
      orderNumber: body.orderNumber || `ORD-${token.slice(0, 5)}-APX`,
      date: new Date().toISOString().split("T")[0],
      customerName: body.customerName || "Verified Customer",
      customerEmail: body.customerEmail || "customer@apexindustrial.com",
      shippingAddress: body.shippingAddress || "100 Market St, Suite 400, San Francisco, CA 94105",
      status: "Confirmed",
      trackingNumber: `APX-TRK-${token}`,
      carrier: "FedEx International Priority",
      subtotal: Number(body.subtotal) || 0,
      discount: Number(body.discount) || 0,
      shipping: Number(body.shipping) || 0,
      total: Number(body.total) || 0,
      items: body.items,
    };

    serverOrders = [newOrder, ...serverOrders];

    if (isDatabaseConfigured()) {
      try {
        const productIds = (body.items as Array<{ id?: string; productId?: string }>)
          .map((i) => i.productId || i.id)
          .filter((id): id is string => Boolean(id));
        const existingProducts =
          productIds.length > 0
            ? await prisma.product.findMany({ where: { id: { in: productIds } }, select: { id: true } })
            : [];
        const validIds = new Set(existingProducts.map((p) => p.id));

        const orderItemsData = (body.items as Array<{ id?: string; productId?: string; price?: number; quantity?: number }>)
          .filter((item) => validIds.has(item.productId || item.id || ""))
          .map((item) => ({
            productId: (item.productId || item.id) as string,
            quantity: Number(item.quantity) || 1,
            unitPrice: Number(item.price) || 0,
          }));

        await prisma.order.create({
          data: {
            id: newOrder.id,
            orderNumber: newOrder.orderNumber,
            customerName: newOrder.customerName,
            customerEmail: newOrder.customerEmail,
            shippingAddress: newOrder.shippingAddress,
            totalAmount: newOrder.total,
            discountAmount: newOrder.discount,
            shippingFee: newOrder.shipping,
            status: "CONFIRMED",
            paymentStatus: "PAID",
            stripeSessionId: newOrder.trackingNumber,
            ...(orderItemsData.length > 0 ? { items: { create: orderItemsData } } : {}),
          },
        });
      } catch (dbErr) {
        console.warn("[Orders API] Database create error, stored in memory:", (dbErr as Error).message);
      }
    }

    return NextResponse.json({
      success: true,
      message: "Order placed and assigned to fulfillment queue",
      order: newOrder,
    });
  } catch {
    return NextResponse.json({ error: "Failed to process order" }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  try {
    const { orderId, status } = await request.json();
    if (!orderId || !status) {
      return NextResponse.json({ error: "Missing orderId or status" }, { status: 400 });
    }

    serverOrders = serverOrders.map((o) =>
      o.id === orderId ? { ...o, status } : o
    );

    if (isDatabaseConfigured()) {
      try {
        await prisma.order.update({
          where: { id: orderId },
          data: { status: String(status).toUpperCase() },
        });
      } catch (dbErr) {
        console.warn("[Orders API] Database update error:", (dbErr as Error).message);
      }
    }

    return NextResponse.json({
      success: true,
      message: "Order status updated",
    });
  } catch {
    return NextResponse.json({ error: "Failed to update order" }, { status: 500 });
  }
}

