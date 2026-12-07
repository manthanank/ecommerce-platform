import { NextResponse } from "next/server";
import { prisma, isDatabaseConfigured } from "@/lib/prisma";
import { getStripeClient, isStripeWebhookConfigured } from "@/lib/stripe";

export async function POST(request: Request) {
  try {
    const rawBody = await request.text();
    const signature = request.headers.get("stripe-signature");

    if (isStripeWebhookConfigured()) {
      const stripe = getStripeClient();
      if (!stripe || !signature) {
        return NextResponse.json({ error: "Missing stripe-signature header" }, { status: 400 });
      }

      const event = stripe.webhooks.constructEvent(
        rawBody,
        signature,
        process.env.STRIPE_WEBHOOK_SECRET as string
      );

      if (event.type === "checkout.session.completed" && isDatabaseConfigured()) {
        const session = event.data.object;
        const orderId = session.metadata?.orderId;
        await prisma.order.updateMany({
          where: {
            OR: [
              { stripeSessionId: session.id },
              ...(orderId ? [{ orderNumber: orderId }] : []),
            ],
          },
          data: {
            paymentStatus: "PAID",
            status: "CONFIRMED",
          },
        });
      }

      return NextResponse.json({ received: true, type: event.type });
    }

    const parsed = rawBody ? JSON.parse(rawBody) : {};
    return NextResponse.json({
      received: true,
      mode: "simulation",
      type: parsed?.type || "checkout.session.completed",
    });
  } catch (error) {
    return NextResponse.json(
      { error: `Webhook verification failed: ${(error as Error).message}` },
      { status: 400 }
    );
  }
}
