import { useState, type FormEvent } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { CalendarPlus, PencilLine, UsersRound } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth-context";
import { calculateAvailableSeats, formatEventDate } from "@/lib/booking-domain";
import { errorMessage, loadOrganizerEvents, type OrganizerEvent } from "@/lib/booking-data";

export const Route = createFileRoute("/admin")({
  head: () => ({
    meta: [
      { title: "Seatline — Event admin" },
      { name: "description", content: "Create events and manage the events you organize with Seatline." },
      { property: "og:title", content: "Seatline — Event admin" },
      { property: "og:description", content: "Create events and manage the events you organize with Seatline." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AdminPage,
});

type EventForm = {
  title: string;
  description: string;
  venue: string;
  startsAt: string;
  capacity: string;
};

const emptyForm: EventForm = { title: "", description: "", venue: "", startsAt: "", capacity: "" };

function toLocalDateTime(value: string) {
  const date = new Date(value);
  const localTime = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return localTime.toISOString().slice(0, 16);
}

function AdminPage() {
  const { user, ready } = useAuth();
  const queryClient = useQueryClient();
  const [form, setForm] = useState<EventForm>(emptyForm);
  const [editing, setEditing] = useState<OrganizerEvent | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const eventsQuery = useQuery({
    queryKey: ["events", "organizer", user?.id],
    queryFn: loadOrganizerEvents,
    enabled: ready && Boolean(user),
  });

  function beginEdit(event: OrganizerEvent) {
    setEditing(event);
    setForm({
      title: event.title,
      description: event.description,
      venue: event.venue,
      startsAt: toLocalDateTime(event.starts_at),
      capacity: String(event.capacity),
    });
    setNotice(null);
    setError(null);
  }

  function resetForm() {
    setEditing(null);
    setForm(emptyForm);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!user) return;
    const startDate = new Date(form.startsAt);
    if (!Number.isFinite(startDate.getTime()) || startDate.getTime() <= Date.now()) {
      setError("Choose a date and time in the future.");
      return;
    }
    setBusy(true);
    setNotice(null);
    setError(null);
    try {
      const eventFields = {
        title: form.title.trim(),
        description: form.description.trim(),
        venue: form.venue.trim(),
        starts_at: startDate.toISOString(),
      };
      if (editing) {
        const { error: updateError } = await supabase
          .from("events")
          .update({ ...eventFields, updated_at: new Date().toISOString() })
          .eq("id", editing.event_id);
        if (updateError) throw updateError;
        setNotice("Event details updated. Its seat capacity stays fixed.");
      } else {
        const { error: insertError } = await supabase.from("events").insert({
          ...eventFields,
          owner_id: user.id,
          capacity: Number(form.capacity),
        });
        if (insertError) throw insertError;
        setNotice("Event created.");
      }
      resetForm();
      await queryClient.invalidateQueries({ queryKey: ["events", "organizer", user.id] });
      await queryClient.invalidateQueries({ queryKey: ["events", "browse"] });
    } catch (caught) {
      setError(errorMessage(caught, "The event could not be saved."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-8">
      <section className="border-b border-border pb-6">
        <div className="mb-3 flex items-center gap-2 text-sm font-medium text-primary">
          <CalendarPlus aria-hidden="true" className="size-4" />
          Organizer workspace
        </div>
        <h1 className="font-display text-3xl font-semibold sm:text-4xl">Admin panel</h1>
        <p className="mt-2 text-sm text-muted-foreground">Create events and manage the ones you organize.</p>
      </section>

      {!ready ? (
        <div className="py-12 text-center text-sm text-muted-foreground">Checking your account…</div>
      ) : !user ? (
        <div className="border-y border-border py-12 text-center">
          <p className="font-medium">Sign in to open the admin panel.</p>
          <Button asChild className="mt-4"><Link to="/auth">Sign in</Link></Button>
        </div>
      ) : (
        <div className="grid items-start gap-8 lg:grid-cols-[minmax(280px,0.8fr)_minmax(0,1.2fr)]">
          <Card className="rounded-md border-border shadow-none">
            <CardHeader className="p-5 pb-3">
              <CardTitle className="font-display text-xl">{editing ? "Edit event" : "Create an event"}</CardTitle>
              <p className="text-sm text-muted-foreground">
                {editing ? "Capacity cannot be changed after an event is created." : "Set the event details and exact seat capacity."}
              </p>
            </CardHeader>
            <CardContent className="p-5 pt-2">
              <form className="space-y-4" onSubmit={(event) => void handleSubmit(event)}>
                <div className="space-y-2">
                  <Label htmlFor="event-title">Event name</Label>
                  <Input id="event-title" maxLength={100} required value={form.title} onChange={(change) => setForm({ ...form, title: change.target.value })} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="event-venue">Venue</Label>
                  <Input id="event-venue" maxLength={160} required value={form.venue} onChange={(change) => setForm({ ...form, venue: change.target.value })} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="event-date">Date and time</Label>
                  <Input id="event-date" type="datetime-local" required value={form.startsAt} onChange={(change) => setForm({ ...form, startsAt: change.target.value })} />
                </div>
                {!editing ? (
                  <div className="space-y-2">
                    <Label htmlFor="event-capacity">Seat capacity</Label>
                    <Input
                      id="event-capacity"
                      type="number"
                      min={1}
                      step={1}
                      required
                      value={form.capacity}
                      onChange={(change) => setForm({ ...form, capacity: change.target.value })}
                    />
                  </div>
                ) : (
                  <div className="flex items-center justify-between border-y border-border py-3 text-sm">
                    <span className="text-muted-foreground">Fixed capacity</span>
                    <span className="font-semibold">{editing.capacity} seats</span>
                  </div>
                )}
                <div className="space-y-2">
                  <Label htmlFor="event-description">Description <span className="text-muted-foreground">(optional)</span></Label>
                  <Textarea id="event-description" maxLength={1200} rows={3} value={form.description} onChange={(change) => setForm({ ...form, description: change.target.value })} />
                </div>
                <div className="flex flex-wrap gap-2 pt-1">
                  <Button type="submit" disabled={busy}>
                    {busy ? "Saving…" : editing ? "Save changes" : "Create event"}
                  </Button>
                  {editing ? <Button type="button" variant="outline" onClick={resetForm}>Cancel edit</Button> : null}
                </div>
                {notice ? <p className="text-sm text-primary" role="status">{notice}</p> : null}
                {error ? <p className="text-sm text-destructive" role="alert">{error}</p> : null}
              </form>
            </CardContent>
          </Card>

          <section className="space-y-4" aria-labelledby="managed-events-heading">
            <div className="flex items-end justify-between gap-3 border-b border-border pb-3">
              <div>
                <h2 id="managed-events-heading" className="font-display text-2xl font-semibold">Your events</h2>
                <p className="mt-1 text-sm text-muted-foreground">Only events created by your account appear here.</p>
              </div>
              <Badge variant="outline">{eventsQuery.data?.length ?? 0}</Badge>
            </div>
            {!eventsQuery.data && eventsQuery.isPending ? (
              <p className="py-8 text-sm text-muted-foreground">Loading your events…</p>
            ) : eventsQuery.error ? (
              <p className="py-8 text-sm text-destructive" role="alert">{errorMessage(eventsQuery.error, "Your events could not be loaded.")}</p>
            ) : eventsQuery.data?.length === 0 ? (
              <div className="border-y border-border py-10 text-center">
                <p className="font-medium">No events created yet</p>
                <p className="mt-1 text-sm text-muted-foreground">Your first event will show here after it is saved.</p>
              </div>
            ) : (
              <div className="space-y-3">
                {eventsQuery.data?.map((event) => (
                  <OrganizerEventCard key={event.event_id} event={event} onEdit={() => beginEdit(event)} />
                ))}
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}

function OrganizerEventCard({ event, onEdit }: { event: OrganizerEvent; onEdit: () => void }) {
  const available = calculateAvailableSeats(event.capacity, event.held_seats, event.booked_seats);
  const reserved = event.held_seats + event.booked_seats;
  return (
    <Card className="rounded-md border-border shadow-none">
      <CardContent className="space-y-4 p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 className="font-display text-lg font-semibold">{event.title}</h3>
            <p className="mt-1 text-sm text-muted-foreground">{formatEventDate(event.starts_at)} · {event.venue}</p>
          </div>
          <Button type="button" size="sm" variant="outline" onClick={onEdit}>
            <PencilLine aria-hidden="true" /> Edit details
          </Button>
        </div>
        <div className="grid grid-cols-3 gap-3 border-y border-border py-3 text-sm">
          <div><p className="text-xs text-muted-foreground">Capacity</p><p className="mt-1 font-semibold">{event.capacity}</p></div>
          <div><p className="text-xs text-muted-foreground">Held</p><p className="mt-1 font-semibold">{event.held_seats}</p></div>
          <div><p className="text-xs text-muted-foreground">Booked</p><p className="mt-1 font-semibold">{event.booked_seats}</p></div>
        </div>
        <div className="flex items-center gap-2 text-sm">
          <UsersRound aria-hidden="true" className="size-4 text-primary" />
          <span><strong>{available}</strong> seats available</span>
          <span className="ml-auto text-xs text-muted-foreground">{reserved} of {event.capacity} taken</span>
        </div>
        <Progress value={event.capacity > 0 ? (reserved / event.capacity) * 100 : 0} aria-label={`${reserved} of ${event.capacity} seats taken`} />
      </CardContent>
    </Card>
  );
}