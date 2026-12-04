import type { Database } from "@/integrations/supabase/types";
import { supabase } from "@/integrations/supabase/client";

export type BrowseEvent = Database["public"]["Functions"]["browse_events"]["Returns"][number];
export type OrganizerEvent = Database["public"]["Functions"]["organizer_events"]["Returns"][number];
export type Reservation = Database["public"]["Functions"]["my_reservations"]["Returns"][number];
export type SeatHold = Database["public"]["Functions"]["create_seat_hold"]["Returns"][number];
export type ConfirmedBooking = Database["public"]["Functions"]["confirm_seat_hold"]["Returns"][number];

export async function loadBrowseEvents() {
  const { data, error } = await supabase.rpc("browse_events");
  if (error) throw new Error(error.message);
  return data ?? [];
}

export async function loadOrganizerEvents() {
  const { data, error } = await supabase.rpc("organizer_events");
  if (error) throw new Error(error.message);
  return data ?? [];
}

export async function loadReservations() {
  const { data, error } = await supabase.rpc("my_reservations");
  if (error) throw new Error(error.message);
  return data ?? [];
}

export async function createSeatHold(eventId: string, seatCount: number, confirmationKey: string) {
  const { data, error } = await supabase.rpc("create_seat_hold", {
    _event_id: eventId,
    _seat_count: seatCount,
    _confirmation_key: confirmationKey,
  });
  if (error) throw new Error(error.message);
  const hold = data[0];
  if (!hold) throw new Error("The hold could not be created. Please try again.");
  return hold;
}

export async function confirmSeatHold(holdId: string, idempotencyKey: string) {
  const { data, error } = await supabase.rpc("confirm_seat_hold", {
    _hold_id: holdId,
    _idempotency_key: idempotencyKey,
  });
  if (error) throw new Error(error.message);
  const booking = data[0];
  if (!booking) throw new Error("The booking could not be confirmed. Please try again.");
  return booking;
}

export async function cancelSeatHold(holdId: string) {
  const { error } = await supabase.rpc("cancel_seat_hold", { _hold_id: holdId });
  if (error) throw new Error(error.message);
}

export async function cancelBooking(bookingId: string) {
  const { error } = await supabase.rpc("cancel_booking", { _booking_id: bookingId });
  if (error) throw new Error(error.message);
}

export function errorMessage(error: unknown, fallback: string) {
  return error instanceof Error ? error.message : fallback;
}