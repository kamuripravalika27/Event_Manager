import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { CalendarClock, Clock3, TicketCheck } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useAuth } from "@/lib/auth-context";
import { formatCountdown, formatEventDate, isHoldExpired } from "@/lib/booking-domain";
import { cancelBooking, cancelSeatHold, confirmSeatHold, errorMessage, loadReservations } from "@/lib/booking-data";

export const Route = createFileRoute("/bookings")({
  head: () => ({
    meta: [
      { title: "Seatline — My bookings" },
      { name: "description", content: "Review your Seatline seat holds and confirmed bookings." },
      { property: "og:title", content: "Seatline — My bookings" },
      { property: "og:description", content: "Review your Seatline seat holds and confirmed bookings." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: BookingsPage,
});

function BookingsPage() {
  const { user, ready } = useAuth();
  const queryClient = useQueryClient();
  const [now, setNow] = useState(() => Date.now());
  const [workingId, setWorkingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const reservationQuery = useQuery({
    queryKey: ["reservations", user?.id],
    queryFn: loadReservations,
    enabled: ready && Boolean(user),
    refetchInterval: user ? 20_000 : false,
  });

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1_000);
    return () => window.clearInterval(timer);
  }, []);

  async function runAction(id: string, action: "confirm" | "cancel-hold" | "cancel-booking", key?: string) {
    setWorkingId(id);
    setError(null);
    try {
      if (action === "confirm" && key) await confirmSeatHold(id, key);
      if (action === "cancel-hold") await cancelSeatHold(id);
      if (action === "cancel-booking") await cancelBooking(id);
      await queryClient.invalidateQueries({ queryKey: ["reservations", user?.id] });
      await queryClient.invalidateQueries({ queryKey: ["events", "browse"] });
    } catch (caught) {
      setError(errorMessage(caught, "That action could not be completed."));
    } finally {
      setWorkingId(null);
    }
  }

  return (
    <div className="space-y-7">
      <section className="border-b border-border pb-6">
        <div className="mb-3 flex items-center gap-2 text-sm font-medium text-primary">
          <TicketCheck aria-hidden="true" className="size-4" />
          Your account
        </div>
        <h1 className="font-display text-3xl font-semibold sm:text-4xl">My bookings</h1>
        <p className="mt-2 text-sm text-muted-foreground">Current holds and confirmed seats, in one place.</p>
      </section>

      {!ready ? (
        <div className="py-12 text-center text-sm text-muted-foreground">Checking your account…</div>
      ) : !user ? (
        <div className="border-y border-border py-12 text-center">
          <p className="font-medium">Sign in to see your bookings.</p>
          <Button asChild className="mt-4"><Link to="/auth">Sign in</Link></Button>
        </div>
      ) : reservationQuery.isPending ? (
        <div className="py-12 text-center text-sm text-muted-foreground">Loading your bookings…</div>
      ) : reservationQuery.error ? (
        <p className="py-12 text-center text-sm text-destructive" role="alert">
          {errorMessage(reservationQuery.error, "Your bookings could not be loaded.")}
        </p>
      ) : reservationQuery.data.length === 0 ? (
        <div className="grid min-h-64 place-items-center border-y border-border py-12 text-center">
          <div>
            <span className="mx-auto grid size-12 place-items-center rounded-full bg-secondary text-primary">
              <CalendarClock aria-hidden="true" className="size-6" />
            </span>
            <h2 className="mt-4 font-display text-2xl font-semibold">Nothing booked yet</h2>
            <p className="mt-2 text-sm text-muted-foreground">Your holds and bookings will appear here.</p>
            <Button asChild variant="outline" className="mt-4"><Link to="/">Browse events</Link></Button>
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          {reservationQuery.data.map((reservation) => {
            const holdExpired = reservation.record_type === "hold" &&
              (reservation.status === "expired" || (reservation.status === "active" && isHoldExpired(reservation.expires_at, now)));
            const activeHold = reservation.record_type === "hold" && reservation.status === "active" && !holdExpired;
            const activeBooking = reservation.record_type === "booking" && reservation.status === "confirmed";
            const badgeVariant = reservation.status === "confirmed" ? "default" : reservation.status === "active" ? "secondary" : "outline";

            return (
              <Card key={`${reservation.record_type}-${reservation.record_id}`} className="rounded-md border-border shadow-none">
                <CardContent className="flex flex-col justify-between gap-5 p-5 sm:flex-row sm:items-center">
                  <div className="min-w-0 space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant={badgeVariant}>{holdExpired ? "Expired" : reservation.status}</Badge>
                      <span className="text-xs uppercase text-muted-foreground">
                        {reservation.record_type === "hold" ? "Seat hold" : "Booking"}
                      </span>
                    </div>
                    <h2 className="font-display text-lg font-semibold">{reservation.event_title}</h2>
                    <p className="text-sm text-muted-foreground">
                      {formatEventDate(reservation.starts_at)} <span aria-hidden="true">·</span> {reservation.venue}
                    </p>
                    <p className="text-sm text-muted-foreground">
                      {reservation.seat_count} {reservation.seat_count === 1 ? "seat" : "seats"}
                      {activeHold ? (
                        <span className="ml-3 inline-flex items-center gap-1 font-medium text-accent-foreground">
                          <Clock3 aria-hidden="true" className="size-3.5" />
                          {formatCountdown(reservation.expires_at, now)} left
                        </span>
                      ) : null}
                    </p>
                  </div>
                  <div className="flex shrink-0 flex-wrap gap-2">
                    {activeHold ? (
                      <>
                        <Button
                          type="button"
                          disabled={workingId === reservation.record_id}
                          onClick={() => void runAction(reservation.record_id, "confirm", reservation.confirmation_key)}
                        >
                          Confirm booking
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          disabled={workingId === reservation.record_id}
                          onClick={() => void runAction(reservation.record_id, "cancel-hold")}
                        >
                          Cancel hold
                        </Button>
                      </>
                    ) : activeBooking ? (
                      <Button
                        type="button"
                        variant="outline"
                        disabled={workingId === reservation.record_id}
                        onClick={() => void runAction(reservation.record_id, "cancel-booking")}
                      >
                        Cancel booking
                      </Button>
                    ) : null}
                  </div>
                </CardContent>
              </Card>
            );
          })}
          {error ? <p className="text-sm text-destructive" role="alert">{error}</p> : null}
        </div>
      )}
    </div>
  );
}