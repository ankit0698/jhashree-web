import type { NextApiRequest, NextApiResponse } from "next";

import {
  confirmRegistrationPayment,
  markRefundFromWebhook,
} from "@/lib/battleofmbi/payments";
import { getRazorpayWebhookSecret } from "@/lib/razorpay/env";
import { isValidWebhookSignature } from "@/lib/razorpay/signature";

// The signature is computed over the exact raw body.
export const config = { api: { bodyParser: false } };

async function readRawBody(request: NextApiRequest) {
  const chunks: Buffer[] = [];
  for await (const chunk of request) {
    chunks.push(typeof chunk === "string" ? Buffer.from(chunk) : chunk);
  }
  return Buffer.concat(chunks).toString("utf8");
}

type WebhookPayload = {
  event?: string;
  payload?: {
    payment?: { entity?: { id?: string; order_id?: string } };
    refund?: { entity?: { id?: string; payment_id?: string } };
  };
};

/**
 * Razorpay webhook (Dashboard → Webhooks):
 *   URL: https://jhashreeproductions.com/api/battleofmbi/webhook
 *   Events: payment.captured, refund.processed, refund.failed
 * Books the slot even if the player closed the tab after paying.
 * Events for other site features (no matching custom_payments row) are ignored.
 */
export default async function handler(request: NextApiRequest, response: NextApiResponse) {
  if (request.method !== "POST") {
    response.setHeader("Allow", "POST");
    response.status(405).json({ error: "Method not allowed." });
    return;
  }

  try {
    const rawBody = await readRawBody(request);
    const signature = String(request.headers["x-razorpay-signature"] ?? "");
    if (
      !signature ||
      !isValidWebhookSignature({ rawBody, signature, webhookSecret: getRazorpayWebhookSecret() })
    ) {
      response.status(400).json({ error: "Invalid signature." });
      return;
    }

    const event = JSON.parse(rawBody) as WebhookPayload;

    if (event.event === "payment.captured") {
      const payment = event.payload?.payment?.entity;
      // Orders that are not Battle of MBI payments are not found and ignored.
      if (payment?.order_id && payment.id) {
        await confirmRegistrationPayment(payment.order_id, payment.id);
      }
    } else if (event.event === "refund.processed" || event.event === "refund.failed") {
      const refund = event.payload?.refund?.entity;
      // Only rows in custom_payments are updated; other refunds are ignored.
      if (refund?.id && refund.payment_id) {
        await markRefundFromWebhook(refund.payment_id, refund.id, event.event);
      }
    }

    response.status(200).json({ ok: true });
  } catch (error) {
    // Non-2xx makes Razorpay retry the delivery.
    console.error("[battleofmbi] webhook failed", error);
    response.status(500).json({ error: "Webhook handling failed." });
  }
}
