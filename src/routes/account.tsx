import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { BadgeCheck, CircleUserRound } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth-context";
import { errorMessage } from "@/lib/booking-data";

export const Route = createFileRoute("/account")({
  head: () => ({
    meta: [
      { title: "Seatline — Account settings" },
      { name: "description", content: "Manage your Seatline display name and account details." },
      { property: "og:title", content: "Seatline — Account settings" },
      { property: "og:description", content: "Manage your Seatline display name and account details." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AccountPage,
});

function AccountPage() {
  const { user, ready } = useAuth();
  const queryClient = useQueryClient();
  const [draftName, setDraftName] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const profileQuery = useQuery({
    queryKey: ["profile", user?.id],
    enabled: ready && Boolean(user),
    queryFn: async () => {
      if (!user) throw new Error("Sign in to view your account.");
      const { data, error: profileError } = await supabase
        .from("profiles")
        .select("display_name")
        .eq("id", user.id)
        .maybeSingle();
      if (profileError) throw new Error(profileError.message);
      return data;
    },
  });

  async function saveProfile(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!user) return;
    const displayName = (draftName ?? profileQuery.data?.display_name ?? "").trim();
    if (!displayName || displayName.length > 80) {
      setError("Enter a display name between 1 and 80 characters.");
      return;
    }
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const { error: updateError } = await supabase
        .from("profiles")
        .update({ display_name: displayName, updated_at: new Date().toISOString() })
        .eq("id", user.id);
      if (updateError) throw updateError;
      setDraftName(displayName);
      setNotice("Account details saved.");
      await queryClient.invalidateQueries({ queryKey: ["profile", user.id] });
    } catch (caught) {
      setError(errorMessage(caught, "Your account details could not be saved."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-7">
      <section className="border-b border-border pb-6">
        <div className="mb-3 flex items-center gap-2 text-sm font-medium text-primary">
          <CircleUserRound aria-hidden="true" className="size-4" />
          Your details
        </div>
        <h1 className="font-display text-3xl font-semibold sm:text-4xl">Account</h1>
        <p className="mt-2 text-sm text-muted-foreground">Update the name shown on your Seatline account.</p>
      </section>

      {!ready ? (
        <div className="py-12 text-center text-sm text-muted-foreground">Checking your account…</div>
      ) : !user ? (
        <div className="border-y border-border py-12 text-center">
          <p className="font-medium">Sign in to manage your account.</p>
          <Button asChild className="mt-4"><Link to="/auth">Sign in</Link></Button>
        </div>
      ) : profileQuery.isPending ? (
        <div className="py-12 text-center text-sm text-muted-foreground">Loading account details…</div>
      ) : profileQuery.error ? (
        <p className="py-8 text-sm text-destructive" role="alert">{errorMessage(profileQuery.error, "Account details could not be loaded.")}</p>
      ) : (
        <Card className="rounded-md border-border shadow-none">
          <CardHeader className="p-5 pb-3">
            <CardTitle className="flex items-center gap-2 font-display text-xl">
              <BadgeCheck aria-hidden="true" className="size-5 text-primary" />
              Personal details
            </CardTitle>
          </CardHeader>
          <CardContent className="p-5 pt-2">
            <form className="max-w-xl space-y-5" onSubmit={(event) => void saveProfile(event)}>
              <div className="space-y-2">
                <Label htmlFor="account-name">Display name</Label>
                <Input
                  id="account-name"
                  autoComplete="name"
                  maxLength={80}
                  required
                  value={draftName ?? profileQuery.data?.display_name ?? ""}
                  onChange={(event) => setDraftName(event.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="account-email">Email</Label>
                <Input id="account-email" type="email" value={user.email ?? ""} readOnly />
              </div>
              <Button type="submit" disabled={busy}>{busy ? "Saving…" : "Save account"}</Button>
              {notice ? <p className="text-sm text-primary" role="status">{notice}</p> : null}
              {error ? <p className="text-sm text-destructive" role="alert">{error}</p> : null}
            </form>
          </CardContent>
        </Card>
      )}
    </div>
  );
}