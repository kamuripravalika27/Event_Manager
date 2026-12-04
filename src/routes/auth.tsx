import { useState, type FormEvent } from "react";
import { createFileRoute, Link, useRouter } from "@tanstack/react-router";
import { ArrowRight, LoaderCircle, LockKeyhole, Mail } from "lucide-react";
import { LovableMark } from "@lovable.dev/cloud-auth-js/react";

import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { lovable } from "@/integrations/lovable";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth-context";
import { errorMessage } from "@/lib/booking-data";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { title: "Seatline — Sign in or create an account" },
      { name: "description", content: "Sign in or create a Seatline account to reserve event seats." },
      { property: "og:title", content: "Seatline — Account access" },
      { property: "og:description", content: "Sign in or create a Seatline account to reserve event seats." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AuthPage,
});

type AuthMode = "sign-in" | "sign-up";

function AuthPage() {
  const router = useRouter();
  const { user, ready } = useAuth();
  const [mode, setMode] = useState<AuthMode>("sign-in");
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setMessage(null);
    setError(null);
    try {
      if (mode === "sign-up") {
        const { data, error: signUpError } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            emailRedirectTo: window.location.origin,
            data: { display_name: displayName.trim() },
          },
        });
        if (signUpError) throw signUpError;
        if (data.session) {
          await router.navigate({ to: "/" });
        } else {
          setMessage("Check your email to confirm your account, then sign in.");
        }
      } else {
        const { error: signInError } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (signInError) throw signInError;
        await router.navigate({ to: "/" });
      }
    } catch (caught) {
      setError(errorMessage(caught, "We couldn't complete that request."));
    } finally {
      setBusy(false);
    }
  }

  async function handleSocialSignIn(provider: "google" | "lovable") {
    setBusy(true);
    setMessage(null);
    setError(null);
    try {
      const result = await lovable.auth.signInWithOAuth(provider, { redirect_uri: window.location.origin });
      if (result.error) throw result.error;
      if (result.redirected) return;
      await router.navigate({ to: "/" });
    } catch (caught) {
      setError(errorMessage(caught, "That sign-in option isn't available right now."));
    } finally {
      setBusy(false);
    }
  }

  if (ready && user) {
    return (
      <div className="mx-auto max-w-xl border-y border-border py-12 text-center">
        <span className="mx-auto grid size-14 place-items-center rounded-full bg-secondary text-primary">
          <Mail aria-hidden="true" className="size-6" />
        </span>
        <h1 className="mt-4 font-display text-3xl font-semibold">You’re signed in</h1>
        <p className="mt-2 text-sm text-muted-foreground">{user.email}</p>
        <Button asChild className="mt-5">
          <Link to="/">
            Browse events <ArrowRight aria-hidden="true" />
          </Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="mx-auto grid max-w-5xl gap-10 lg:grid-cols-[0.85fr_1.15fr] lg:items-center">
      <section className="max-w-md">
        <Badge className="mb-4" variant="secondary">Seatline account</Badge>
        <h1 className="font-display text-3xl font-semibold sm:text-4xl">
          Your next seat starts here.
        </h1>
        <p className="mt-3 text-sm leading-6 text-muted-foreground">
          Sign in to browse events, hold seats, and keep your bookings together.
        </p>
      </section>

      <Card className="rounded-md border-border shadow-none">
        <CardHeader className="space-y-4 p-6 sm:p-8">
          <div className="grid grid-cols-2 gap-1 rounded-md bg-muted p-1" role="group" aria-label="Account mode">
            <Button
              type="button"
              variant={mode === "sign-in" ? "secondary" : "ghost"}
              onClick={() => { setMode("sign-in"); setMessage(null); setError(null); }}
            >
              Sign in
            </Button>
            <Button
              type="button"
              variant={mode === "sign-up" ? "secondary" : "ghost"}
              onClick={() => { setMode("sign-up"); setMessage(null); setError(null); }}
            >
              Create account
            </Button>
          </div>
          <div>
            <CardTitle className="font-display text-2xl">
              {mode === "sign-in" ? "Welcome back" : "Create your account"}
            </CardTitle>
            <p className="mt-2 text-sm text-muted-foreground">
              {mode === "sign-in" ? "Pick up where you left off." : "Your display name will appear on your account."}
            </p>
          </div>
        </CardHeader>
        <CardContent className="space-y-5 px-6 pb-7 sm:px-8">
          <form className="space-y-4" onSubmit={(event) => void handleSubmit(event)}>
            {mode === "sign-up" ? (
              <div className="space-y-2">
                <Label htmlFor="display-name">Display name</Label>
                <Input
                  id="display-name"
                  autoComplete="name"
                  maxLength={80}
                  required
                  value={displayName}
                  onChange={(event) => setDisplayName(event.target.value)}
                />
              </div>
            ) : null}
            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(event) => setEmail(event.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="password">Password</Label>
              <div className="relative">
                <LockKeyhole aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  id="password"
                  className="pl-9"
                  type="password"
                  autoComplete={mode === "sign-in" ? "current-password" : "new-password"}
                  minLength={8}
                  required
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                />
              </div>
            </div>
            <Button className="w-full" type="submit" disabled={busy}>
              {busy ? <LoaderCircle aria-hidden="true" className="animate-spin" /> : null}
              {mode === "sign-in" ? "Sign in" : "Create account"}
            </Button>
          </form>

          <div className="relative py-1 text-center text-xs text-muted-foreground">
            <span className="bg-card px-2">or continue with</span>
            <span className="absolute inset-x-0 top-1/2 -z-10 border-t border-border" />
          </div>
          <div className="grid gap-2 sm:grid-cols-2">
            <Button
              type="button"
              variant="outline"
              className="w-full"
              disabled={busy}
              onClick={() => void handleSocialSignIn("google")}
            >
              <GoogleMark />
              Continue with Google
            </Button>
            <Button
              type="button"
              variant="outline"
              className="w-full"
              disabled={busy}
              onClick={() => void handleSocialSignIn("lovable")}
            >
              <LovableMark />
              Continue with Lovable
            </Button>
          </div>
          {message ? <p className="text-sm text-primary" role="status">{message}</p> : null}
          {error ? <p className="text-sm text-destructive" role="alert">{error}</p> : null}
          <p className="text-center text-xs text-muted-foreground">
            By continuing, you agree to use your own account for your bookings.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}

function GoogleMark() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="size-[18px] shrink-0">
      <path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z" />
      <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z" />
      <path fill="#FBBC05" d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z" />
      <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z" />
    </svg>
  );
}