import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, CalendarDays, Clock3, RefreshCw, TicketCheck } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { useAuth } from "@/lib/auth-context";
import {
  calculateAvailableSeats,
  canHoldSeats,
  formatCountdown,
  formatEventDate,
  isHoldExpired,
} from "@/lib/booking-domain";
import {
  cancelSeatHold,
  confirmSeatHold,
  createSeatHold,
  errorMessage,
  loadBrowseEvents,
  type BrowseEvent,
  type SeatHold,
} from "@/lib/booking-data";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Seatline — Browse upcoming events" },
      { name: "description", content: "Browse upcoming events and reserve available seats with Seatline." },
      { property: "og:title", content: "Seatline — Browse upcoming events" },
      { property: "og:description", content: "Browse upcoming events and reserve available seats with Seatline." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: EventBrowsePage,
});

function EventBrowsePage() {
  const { user, ready } = useAuth();
  const queryClient = useQueryClient();
  const [now, setNow] = useState(() => Date.now());
  const eventQuery = useQuery({
    queryKey: ["events", "browse"],
    queryFn: loadBrowseEvents,
    enabled: ready && Boolean(user),
    refetchInterval: user ? 15_000 : false,
    staleTime: 8_000,
  });

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1_000);
    return () => window.clearInterval(timer);
  }, []);

  const refresh = () => void eventQuery.refetch();

  return (
    <div className="space-y-8">
      <section className="flex flex-col justify-between gap-5 border-b border-border pb-6 sm:flex-row sm:items-end">
        <div>
          <div className="mb-3 flex items-center gap-2 text-sm font-medium text-primary">
            <span className="size-2 rounded-full bg-primary" aria-hidden="true" />
            Upcoming events
          </div>
          <h1 className="font-display text-3xl font-semibold sm:text-4xl">Find your next seat.</h1>
          <p className="mt-2 max-w-xl text-sm text-muted-foreground">
            Live inventory, held fairly until the timer runs out.
          </p>
        </div>
        <Button type="button" variant="outline" onClick={refresh} disabled={!user || eventQuery.isFetching}>
          <RefreshCw aria-hidden="true" className={eventQuery.isFetching ? "animate-spin" : undefined} />
          Refresh
        </Button>
      </section>

      {!ready ? (
        <div className="py-16 text-center text-sm text-muted-foreground">Checking your account…</div>
      ) : !user ? (
        <SignInPrompt />
      ) : eventQuery.isPending ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3" aria-label="Loading events">
          {[0, 1, 2].map((item) => (
            <div key={item} className="h-72 animate-pulse rounded-md bg-muted" />
          ))}
        </div>
      ) : eventQuery.error ? (
        <div className="border-y border-border py-12 text-center" role="alert">
          <p className="font-medium">Events could not be loaded.</p>
          <p className="mt-1 text-sm text-muted-foreground">{errorMessage(eventQuery.error, "Please try again.")}</p>
          <Button className="mt-4" variant="outline" onClick={refresh}>
            Try again
          </Button>
        </div>
      ) : eventQuery.data.length === 0 ? (
        <EmptyEvents />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {eventQuery.data.map((event) => (
            <EventCard
              key={event.event_id}
              event={event}
              now={now}
              onChanged={() => {
                void queryClient.invalidateQueries({ queryKey: ["events", "browse"] });
                void queryClient.invalidateQueries({ queryKey: ["reservations"] });
              }}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function SignInPrompt() {
  return (
    <div className="grid min-h-72 place-items-center border-y border-border py-12 text-center">
      <div className="max-w-md">
        <span className="mx-auto grid size-14 place-items-center rounded-full bg-secondary text-primary">
          <TicketCheck aria-hidden="true" className="size-7" />
        </span>
        <h2 className="mt-4 font-display text-2xl font-semibold">Sign in to browse</h2>
        <p className="mt-2 text-sm text-muted-foreground">Your event list and seat holds are tied to your account.</p>
        <Button asChild className="mt-5">
          <Link to="/auth">
            Continue to sign in <ArrowRight aria-hidden="true" />
          </Link>
        </Button>
      </div>
    </div>
  );
}

function EmptyEvents() {
  return (
    <div className="grid min-h-72 place-items-center border-y border-border py-12 text-center">
      <div className="max-w-md">
        <span className="mx-auto grid size-14 place-items-center rounded-full bg-secondary text-primary">
          <CalendarDays aria-hidden="true" className="size-7" />
        </span>
        <h2 className="mt-4 font-display text-2xl font-semibold">No upcoming events yet</h2>
        <p className="mt-2 text-sm text-muted-foreground">When an organizer adds an event, it will appear here.</p>
        <Button asChild variant="outline" className="mt-5">
          <Link to="/admin">Open admin panel</Link>
        </Button>
      </div>
    </div>
  );
}

function EventCard({ event, now, onChanged }: { event: BrowseEvent; now: number; onChanged: () => void }) {
  const { user } = useAuth();
  const [seatCount, setSeatCount] = useState(1);
  const [hold, setHold] = useState<SeatHold | null>(null);
  const [requestKey, setRequestKey] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmed, setConfirmed] = useState(false);
  const availableSeats = calculateAvailableSeats(event.capacity, event.held_seats, event.booked_seats);
  const expired = hold ? isHoldExpired(hold.expires_at, now) : false;
  const progress = event.capacity > 0 ? ((event.capacity - availableSeats) / event.capacity) * 100 : 0;

  async function handleHold() {
    if (!user) return;
    const key = requestKey ?? crypto.randomUUID();
    setRequestKey(key);
    setBusy(true);
    setError(null);
    try {
      const created = await createSeatHold(event.event_id, seatCount, key);
      setHold(created);
      setRequestKey(null);
      onChanged();
    } catch (caught) {
      setError(errorMessage(caught, "Your hold could not be created."));
    } finally {
      setBusy(false);
    }
  }

  async function handleConfirm() {
    if (!hold) return;
    setBusy(true);
    setError(null);
    try {
      await confirmSeatHold(hold.hold_id, hold.confirmation_key);
      setHold(null);
      setConfirmed(true);
      onChanged();
    } catch (caught) {
      setError(errorMessage(caught, "Your booking could not be confirmed."));
    } finally {
      setBusy(false);
    }
  }

  async function handleCancel() {
    if (!hold) return;
    setBusy(true);
    setError(null);
    try {
      await cancelSeatHold(hold.hold_id);
      setHold(null);
      setRequestKey(null);
      onChanged();
    } catch (caught) {
      setError(errorMessage(caught, "Your hold could not be cancelled."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card className="overflow-hidden rounded-md border-border shadow-none">
      <div className="flex items-center justify-between gap-3 bg-secondary px-5 py-4">
        <div className="flex items-center gap-2 text-sm font-semibold text-secondary-foreground">
          <CalendarDays aria-hidden="true" className="size-4" />
          {formatEventDate(event.starts_at)}
        </div>
        <Badge variant={availableSeats > 0 ? "secondary" : "outline"}>
          {availableSeats > 0 ? `${availableSeats} left` : "Full"}
        </Badge>
      </div>
      <CardContent className="space-y-4 p-5">
        <div>
          <h2 className="font-display text-xl font-semibold leading-snug">{event.title}</h2>
          <p className="mt-1 text-sm text-muted-foreground">{event.venue}</p>
        </div>
        {event.description ? <p className="line-clamp-2 text-sm text-muted-foreground">{event.description}</p> : null}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>{event.booked_seats + event.held_seats} of {event.capacity} seats taken</span>
            <span>{availableSeats} available</span>
          </div>
          <Progress value={progress} aria-label={`${availableSeats} of ${event.capacity} seats available`} />
        </div>

        {confirmed ? (
          <div className="flex items-center gap-2 border-t border-border pt-4 text-sm font-medium text-primary">
            <TicketCheck aria-hidden="true" className="size-4" />
            Booking confirmed
          </div>
        ) : hold && !expired ? (
          <div className="space-y-3 border-t border-border pt-4">
            <div className="flex items-center justify-between gap-3">
              <span className="flex items-center gap-2 text-sm font-medium">
                <Clock3 aria-hidden="true" className="size-4 text-accent" />
                Held for {seatCount} {seatCount === 1 ? "seat" : "seats"}
              </span>
              <span className="font-mono text-lg font-semibold tabular-nums" aria-live="polite">
                {formatCountdown(hold.expires_at, now)}
              </span>
            </div>
            <div className="flex gap-2">
              <Button type="button" className="flex-1" disabled={busy} onClick={() => void handleConfirm()}>
                Confirm booking
              </Button>
              <Button type="button" variant="outline" disabled={busy} onClick={() => void handleCancel()}>
                Cancel hold
              </Button>
            </div>
          </div>
        ) : (
          <div className="space-y-3 border-t border-border pt-4">
            {expired ? <p className="text-xs font-medium text-muted-foreground">That hold expired. Choose seats again.</p> : null}
            <div className="flex items-end gap-3">
              <label className="min-w-24 flex-1 text-xs font-medium text-muted-foreground" htmlFor={`seats-${event.event_id}`}>
                Seats
                <Input
                  id={`seats-${event.event_id}`}
                  className="mt-1"
                  type="number"
                  min={1}
                  max={Math.max(1, availableSeats)}
                  step={1}
                  value={seatCount}
                  disabled={Boolean(requestKey) || availableSeats < 1}
                  onChange={(change) => setSeatCount(Number(change.target.value))}
                />
              </label>
              {user ? (
                <Button
                  type="button"
                  className="flex-1"
                  disabled={busy || !canHoldSeats(seatCount, availableSeats)}
                  onClick={() => void handleHold()}
                >
                  {busy ? "Holding…" : requestKey ? "Retry hold" : "Hold seats"}
                  <ArrowRight aria-hidden="true" />
                </Button>
              ) : (
                <Button asChild className="flex-1">
                  <Link to="/auth">Sign in to hold</Link>
                </Button>
              )}
            </div>
          </div>
        )}
        {error ? <p className="text-sm text-destructive" role="alert">{error}</p> : null}
      </CardContent>
    </Card>
  );
}