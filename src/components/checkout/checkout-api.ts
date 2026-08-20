import type {
  ApiErrorBody,
  CheckoutSummary,
  ConfirmDemoBookingInput,
  ConfirmDemoBookingResult,
} from "@/lib/types";

async function checkoutError(response: Response) {
  try {
    const body = (await response.json()) as ApiErrorBody;
    return body.error?.message ?? "The checkout desk is unavailable.";
  } catch {
    return "The checkout desk is unavailable.";
  }
}

export async function fetchCheckoutSummary(
  bookingId: string,
  signal?: AbortSignal,
) {
  const response = await fetch(
    `/api/bookings/checkout?bookingId=${encodeURIComponent(bookingId)}`,
    { signal },
  );
  if (!response.ok) throw new Error(await checkoutError(response));
  return (await response.json()) as CheckoutSummary;
}

export async function confirmCheckout(input: ConfirmDemoBookingInput) {
  const response = await fetch("/api/bookings/confirm", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(input),
  });
  const body = (await response.json()) as
    ConfirmDemoBookingResult | ApiErrorBody;

  // A declined dummy payment is an intentional demo result, not a failed
  // checkout request. The API uses 402 to mirror a processor decline while the
  // client keeps the held seats available for a retry.
  if (
    response.status === 402 &&
    "status" in body &&
    body.status === "declined"
  ) {
    return body;
  }

  if (!response.ok) {
    const message = "error" in body ? body.error?.message : undefined;
    throw new Error(message ?? "The checkout desk is unavailable.");
  }

  return body as ConfirmDemoBookingResult;
}
