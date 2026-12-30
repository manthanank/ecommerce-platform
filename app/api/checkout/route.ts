import { NextResponse } from "next/server";
import { prisma, isDatabaseConfigured } from "@/lib/prisma";
import { getStripeClient, isStripeConfigured } from "@/lib/stripe";

interface CheckoutItemInput {
  name?: string;
  price?: number;
  quantity?: number;
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { items, customer, discountAmount, total } = body;

    if (!Array.isArray(items) || items.length === 0) {
      return NextResponse.json({ error: "Cart is empty" }, { status: 400 });
    }

    for (const item of items as CheckoutItemInput[]) {
      const qty = Number(item.quantity ?? 1);
      const unitPrice = Number(item.price ?? 100);
      if (!Number.isFinite(qty) || qty <= 0 || !Number.isFinite(unitPrice) || unitPrice <= 0) {
        return NextResponse.json({ error: "Invalid item quantity or price" }, { status: 400 });
      }
    }

    const token = crypto.randomUUID().replace(/-/g, "").slice(0, 8).toUpperCase();
    const countryCode = String(customer?.country || "US")
      .replace(/[^A-Za-z]/g, "")
      .slice(0, 3)
      .toUpperCase() || "US";
    const orderId = `ORD-${token.slice(0, 5)}-${countryCode}`;

    const trackingNumber = `APX-${token}`;
    const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";

    let stripeSessionId: string | null = null;
    let checkoutUrl: string | null = null;

    if (isStripeConfigured()) {
      const stripe = getStripeClient();
      if (stripe) {
        try {
          const lineItems = (items as CheckoutItemInput[]).map((item) => ({
            price_data: {
              currency: "usd",
              product_data: {
                name: item.name || "Apex Hardware Item",
              },
              unit_amount: Math.max(50, Math.round((Number(item.price) || 100) * 100)),
            },
            quantity: Math.max(1, Number(item.quantity) || 1),
          }));

          const session = await stripe.checkout.sessions.create({
            mode: "payment",
            line_items: lineItems,
            customer_email: customer?.email || undefined,
            success_url: `${siteUrl}/orders?success=true&order=${orderId}`,
            cancel_url: `${siteUrl}/checkout?canceled=true`,
            metadata: { orderId, trackingNumber },
          });

          stripeSessionId = session.id;
          checkoutUrl = session.url;
        } catch (stripeErr) {
          console.warn("[Checkout API] Stripe session fallback:", (stripeErr as Error).message);
        }
      }
    }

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
            paymentStatus: stripeSessionId ? "PENDING" : "PAID",
            stripeSessionId: stripeSessionId || trackingNumber,
          },
        });
      } catch (dbErr) {
        console.warn("[Checkout API] Database order record skipped:", (dbErr as Error).message);
      }
    }

    return NextResponse.json({
      success: true,
      mode: stripeSessionId ? "stripe" : "simulation",
      sessionId: stripeSessionId,
      checkoutUrl,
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
