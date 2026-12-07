import { NextResponse } from "next/server";
import { prisma, isDatabaseConfigured } from "@/lib/prisma";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { items, customer, discountAmount, total } = body;

    if (!items || !items.length) {
      return NextResponse.json({ error: "Cart is empty" }, { status: 400 });
    }

    const orderId = `ORD-${Math.floor(10000 + Math.random() * 90000)}-${(
      customer?.country || "US"
    ).toUpperCase()}`;

    const trackingNumber = `APX-${Math.random().toString(36).substring(2, 10).toUpperCase()}`;

    if (isDatabaseConfigured()) {
      try {
        await prisma.order.create({
          data: {
            orderNumber: orderId,
            customerName: customer?.name || "Verified Customer",
            customerEmail: customer?.email || "customer@apexindustrial.com",
            shippingAddress: customer?.address || "100 Market St, San Francisco, CA 94105",
            totalAmount: Number(total) || 0,
            discountAmount: Number(discountAmount) || 0,
            shippingFee: 0,
            status: "CONFIRMED",
            paymentStatus: "PAID",
            stripeSessionId: trackingNumber,
          },
        });
      } catch (dbErr) {
        console.warn("[Checkout API] Database order record skipped:", (dbErr as Error).message);
      }
    }

    return NextResponse.json({
      success: true,
      orderId,
      trackingNumber,
      carrier: "DHL Express Global",
      total,
      discountAmount: discountAmount || 0,
      status: "CONFIRMED",
      estimatedDelivery: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toLocaleDateString("en-US", {
        weekday: "short",
        month: "short",
        day: "numeric",
      }),
    });
  } catch {
    return NextResponse.json({ error: "Checkout failed to process" }, { status: 500 });
  }
}
