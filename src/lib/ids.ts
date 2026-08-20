import { createHash, randomBytes } from "node:crypto";

function digest(parts: string[]): string {
  return createHash("sha256").update(parts.join("\u001f")).digest("hex").slice(0, 32);
}

export function bookingDocumentId(userId: string, requestId: string): string {
  return `booking.${digest(["booking", userId, requestId])}`;
}

export function ownerKey(userId: string): string {
  return digest(["owner", userId]);
}

export function seatStateDocumentId(flightId: string, seatCode: string): string {
  const seatHash = createHash("sha256")
    .update(`${flightId}:${seatCode.toUpperCase()}`)
    .digest("hex")
    .slice(0, 40);
  return `seatState.${seatHash}`;
}

export function ticketDocumentId(bookingId: string): string {
  return `ticket.${digest(["ticket", bookingId])}`;
}

export function ticketNumber(bookingId: string): string {
  return `FB-${digest(["number", bookingId]).slice(0, 10).toUpperCase()}`;
}

export function randomConversationId(): string {
  return `conversation_${randomBytes(16).toString("hex")}`;
}
