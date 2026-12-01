import { randomUUID } from "node:crypto";

import { BgmiError, bgmiMessageFor, fromDbError } from "@/lib/battleofmbi/errors";
import { getMatchRow, isRegistrationClosed, playersPerTeam } from "@/lib/battleofmbi/server";
import { getRazorpayClient } from "@/lib/razorpay/client";
import { getRazorpayKeyId } from "@/lib/razorpay/env";
import { getSupabaseAdminClient } from "@/lib/supabase/server";

export type RegisterInput = {
  matchId: string;
  memberIds: string[];
  openForRecruitment: boolean;
};

export type CreateOrderResult =
  | { kind: "booked"; entryId: string }
  | {
      kind: "payment";
      orderId: string;
      amountPaise: number;
      currency: string;
      keyId: string;
      matchTitle: string;
    };

export type ConfirmResult =
  | { outcome: "booked"; entryId: string | null }
  | { outcome: "refund"; message: string; refundStatus: string };

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function parseRegisterInput(body: unknown): RegisterInput {
  const input = (body ?? {}) as Record<string, unknown>;
  const matchId = typeof input.matchId === "string" ? input.matchId : "";
  if (!UUID_PATTERN.test(matchId)) throw new BgmiError("Choose a match.");
  const memberIds = Array.isArray(input.memberIds) ? input.memberIds : [];
  if (
    memberIds.length === 0 ||
    memberIds.length > 4 ||
    memberIds.some((id) => typeof id !== "string" || !UUID_PATTERN.test(id))
  ) {
    throw new BgmiError("Pick your players from your roster.");
  }
  return {
    matchId,
    memberIds: [...new Set(memberIds as string[])],
    openForRecruitment: input.openForRecruitment === true,
  };
}

/**
 * Validates everything we can before taking money. The final, locked check
 * happens again in bgmi_book_entry when the payment is confirmed.
 */
async function precheck(profileId: string, input: RegisterInput) {
  const admin = getSupabaseAdminClient();
  const match = await getMatchRow(input.matchId);

  if (match.status !== "scheduled") throw new BgmiError("This match is not open for registration.", 409);
  if (isRegistrationClosed(match)) throw new BgmiError("Registration Closed — See you in the match.", 409);

  const size = playersPerTeam(match.team_size);
  if (input.memberIds.length > size) {
    throw new BgmiError(`This is a ${match.team_size} match: pick at most ${size} player${size > 1 ? "s" : ""}.`);
  }

  const [{ data: profile }, { data: ban }, { data: existing }, { data: members }, { count }] =
    await Promise.all([
      admin.from("profiles").select("team_name, whatsapp_number").eq("id", profileId).maybeSingle(),
      admin.from("bans").select("id").eq("profile_id", profileId).is("lifted_at", null).limit(1).maybeSingle(),
      admin.from("custom_entries").select("id").eq("custom_id", match.id).eq("profile_id", profileId).maybeSingle(),
      admin.from("team_members").select("id, is_captain").eq("profile_id", profileId).in("id", input.memberIds),
      admin.from("custom_slots").select("id", { count: "exact", head: true }).eq("custom_id", match.id),
    ]);

  if (!profile?.team_name?.trim() || !profile?.whatsapp_number?.trim()) {
    throw new BgmiError("Add your team name and contact number in your profile first.");
  }
  if (ban) throw new BgmiError("Your account is banned from registering.", 403);
  if (existing) throw new BgmiError("Your team is already registered for this match.", 409);
  if (!members || members.length !== input.memberIds.length) {
    throw new BgmiError("Pick players only from your own roster.");
  }
  if (members.filter((member) => member.is_captain).length !== 1) {
    throw new BgmiError("Your captain must be in the lineup.");
  }

  const wantsMerge =
    input.openForRecruitment &&
    match.find_team_enabled &&
    size > 1 &&
    input.memberIds.length < size;

  // A full lobby can still take a recruit who merges into an open team.
  if ((count ?? 0) >= match.max_teams && !wantsMerge) {
    throw new BgmiError("All slots are full. Registration Closed — See you in the match.", 409);
  }

  return { match, wantsMerge };
}

export async function createRegistrationOrder(
  profileId: string,
  input: RegisterInput,
): Promise<CreateOrderResult> {
  const admin = getSupabaseAdminClient();
  const { match, wantsMerge } = await precheck(profileId, input);

  if (match.entry_fee_inr < 1) {
    const { data, error } = await admin.rpc("bgmi_book_entry", {
      p_custom_id: match.id,
      p_profile_id: profileId,
      p_payment_id: null,
      p_member_ids: input.memberIds,
      p_open: wantsMerge,
    });
    if (error) throw fromDbError(error);
    const row = (data as { entry_id: string }[])[0];
    return { kind: "booked", entryId: row.entry_id };
  }

  const order = await getRazorpayClient().orders.create({
    amount: match.entry_fee_inr * 100,
    currency: "INR",
    receipt: `bgmi_${randomUUID().replaceAll("-", "").slice(0, 30)}`,
    notes: { feature: "battleofmbi", custom_id: match.id, profile_id: profileId },
  });

  const { error } = await admin.from("custom_payments").insert({
    custom_id: match.id,
    profile_id: profileId,
    amount_inr: match.entry_fee_inr,
    razorpay_order_id: order.id,
    status: "created",
    member_ids: input.memberIds,
    open_for_recruitment: wantsMerge,
  });
  if (error) throw new BgmiError("Could not start the payment.", 500);

  return {
    kind: "payment",
    orderId: order.id,
    amountPaise: Number(order.amount),
    currency: order.currency,
    keyId: getRazorpayKeyId(),
    matchTitle: match.title,
  };
}

/**
 * Books the slot for a captured payment. Safe to call from both the checkout
 * callback and the webhook: the SQL function locks the payment row and is
 * idempotent. If booking fails after capture, the payment is refunded.
 */
export async function confirmRegistrationPayment(
  orderId: string,
  paymentId: string,
): Promise<ConfirmResult | null> {
  const admin = getSupabaseAdminClient();
  const { data, error } = await admin.rpc("bgmi_confirm_payment", {
    p_order_id: orderId,
    p_payment_id: paymentId,
  });
  if (error) {
    if (error.message?.includes("BGMI_PAYMENT_NOT_FOUND")) return null;
    throw fromDbError(error);
  }

  const row = (data as {
    outcome: "booked" | "refund";
    entry_id: string | null;
    payment_row_id: string;
    reason: string | null;
  }[])[0];

  if (row.outcome === "booked") {
    return { outcome: "booked", entryId: row.entry_id };
  }

  const refundStatus = await refundPayment(row.payment_row_id);
  const reason = bgmiMessageFor(row.reason) ?? "Your slot could not be booked.";
  return {
    outcome: "refund",
    refundStatus,
    message: `${reason} Your payment is being refunded automatically.`,
  };
}

/**
 * Issues a full Razorpay refund once per payment. A claim marker on
 * razorpay_refund_id stops the callback and webhook from refunding twice.
 */
export async function refundPayment(paymentRowId: string): Promise<string> {
  const admin = getSupabaseAdminClient();
  const claim = `claim_${randomUUID()}`;
  const { data: claimed } = await admin
    .from("custom_payments")
    .update({ razorpay_refund_id: claim, status: "refund_pending" })
    .eq("id", paymentRowId)
    .in("status", ["refund_pending", "refund_failed", "paid"])
    .is("razorpay_refund_id", null)
    .select("id, amount_inr, razorpay_payment_id, custom_id")
    .maybeSingle();

  if (!claimed) {
    const { data: current } = await admin
      .from("custom_payments")
      .select("status")
      .eq("id", paymentRowId)
      .maybeSingle();
    return (current?.status as string) ?? "refund_pending";
  }

  if (!claimed.razorpay_payment_id) {
    await admin
      .from("custom_payments")
      .update({ status: "refund_failed", razorpay_refund_id: null })
      .eq("id", paymentRowId);
    return "refund_failed";
  }

  try {
    const refund = await getRazorpayClient().payments.refund(claimed.razorpay_payment_id, {
      amount: claimed.amount_inr * 100,
      speed: "normal",
      notes: { feature: "battleofmbi", custom_id: claimed.custom_id as string },
    });
    const processed = refund.status === "processed";
    await admin
      .from("custom_payments")
      .update({
        razorpay_refund_id: refund.id,
        status: processed ? "refunded" : "refund_pending",
        refunded_at: processed ? new Date().toISOString() : null,
      })
      .eq("id", paymentRowId);
    return processed ? "refunded" : "refund_pending";
  } catch (error) {
    console.error("[battleofmbi] refund failed", paymentRowId, error);
    await admin
      .from("custom_payments")
      .update({ status: "refund_failed", razorpay_refund_id: null })
      .eq("id", paymentRowId);
    return "refund_failed";
  }
}

/** Refund webhook events: finalize refund status. */
export async function markRefundFromWebhook(
  paymentId: string,
  refundId: string,
  event: "refund.processed" | "refund.failed",
) {
  const admin = getSupabaseAdminClient();
  await admin
    .from("custom_payments")
    .update(
      event === "refund.processed"
        ? { status: "refunded", razorpay_refund_id: refundId, refunded_at: new Date().toISOString() }
        : { status: "refund_failed", razorpay_refund_id: null },
    )
    .eq("razorpay_payment_id", paymentId)
    .neq("status", "refunded");
}

/** Admin cancels a match: every paid booking is refunded automatically. */
export async function cancelMatchAndRefund(matchId: string) {
  const admin = getSupabaseAdminClient();
  const match = await getMatchRow(matchId);
  if (match.status === "completed") {
    throw new BgmiError("A completed match cannot be cancelled.", 409);
  }

  if (match.status !== "cancelled") {
    const { error } = await admin
      .from("customs")
      .update({ status: "cancelled", updated_at: new Date().toISOString() })
      .eq("id", matchId);
    if (error) throw new BgmiError("Could not cancel the match.", 500);
  }

  await admin
    .from("custom_payments")
    .update({ refund_reason: "BGMI_CANCELLED" })
    .eq("custom_id", matchId)
    .eq("status", "paid");

  return retryRefunds(matchId, true);
}

/** Refund every payment of a match that still needs one. */
export async function retryRefunds(matchId: string, includePaid = false) {
  const admin = getSupabaseAdminClient();
  const statuses = includePaid
    ? ["paid", "refund_pending", "refund_failed"]
    : ["refund_pending", "refund_failed"];
  const { data, error } = await admin
    .from("custom_payments")
    .select("id")
    .eq("custom_id", matchId)
    .in("status", statuses)
    .is("razorpay_refund_id", null);
  if (error) throw new BgmiError("Could not load payments.", 500);

  const summary = { refunded: 0, pending: 0, failed: 0 };
  for (const payment of data as { id: string }[]) {
    const status = await refundPayment(payment.id);
    if (status === "refunded") summary.refunded += 1;
    else if (status === "refund_failed") summary.failed += 1;
    else summary.pending += 1;
  }
  return summary;
}
