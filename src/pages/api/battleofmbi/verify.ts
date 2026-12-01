import type { NextApiRequest, NextApiResponse } from "next";

import { requirePlayer } from "@/lib/battleofmbi/auth";
import { BgmiError, sendBgmiError } from "@/lib/battleofmbi/errors";
import { confirmRegistrationPayment } from "@/lib/battleofmbi/payments";
import { getRazorpayKeySecret } from "@/lib/razorpay/env";
import { isValidCheckoutSignature } from "@/lib/razorpay/signature";
import { getSupabaseAdminClient } from "@/lib/supabase/server";

/** Razorpay checkout success callback from the browser. */
export default async function handler(request: NextApiRequest, response: NextApiResponse) {
  response.setHeader("Cache-Control", "no-store");
  if (request.method !== "POST") {
    response.setHeader("Allow", "POST");
    response.status(405).json({ error: "Method not allowed." });
    return;
  }
  try {
    const user = await requirePlayer(request);
    const body = (request.body ?? {}) as Record<string, unknown>;
    const orderId = String(body.razorpayOrderId ?? "");
    const paymentId = String(body.razorpayPaymentId ?? "");
    const signature = String(body.razorpaySignature ?? "");
    if (!orderId || !paymentId || !signature) {
      throw new BgmiError("Payment could not be verified.");
    }

    if (
      !isValidCheckoutSignature({
        orderId,
        paymentId,
        signature,
        keySecret: getRazorpayKeySecret(),
      })
    ) {
      throw new BgmiError("Payment could not be verified.");
    }

    const { data: payment } = await getSupabaseAdminClient()
      .from("custom_payments")
      .select("profile_id")
      .eq("razorpay_order_id", orderId)
      .maybeSingle();
    if (!payment || payment.profile_id !== user.id) {
      throw new BgmiError("No payment is waiting to be confirmed.", 404);
    }

    const result = await confirmRegistrationPayment(orderId, paymentId);
    if (!result) throw new BgmiError("No payment is waiting to be confirmed.", 404);
    response.status(200).json(result);
  } catch (error) {
    sendBgmiError(error, response);
  }
}
