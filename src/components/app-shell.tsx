import { Link, useRouterState } from "@tanstack/react-router";
import { CalendarDays, Compass, LogOut, TicketCheck, UserRound } from "lucide-react";

import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/auth-context";

const navigation = [
  { to: "/", label: "Browse", icon: Compass },
  { to: "/bookings", label: "My bookings", icon: TicketCheck },
  { to: "/admin", label: "Admin", icon: CalendarDays },
  { to: "/account", label: "Account", icon: UserRound },
] as const;

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const { user, ready, signOut } = useAuth();

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="border-b border-border bg-card">
        <div className="mx-auto flex max-w-7xl flex-col gap-4 px-4 py-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between gap-3">
            <Link to="/" className="inline-flex min-w-0 items-center gap-2.5 text-foreground">
              <span className="grid size-10 shrink-0 place-items-center rounded-md bg-primary text-primary-foreground">
                <TicketCheck aria-hidden="true" className="size-5" />
              </span>
              <span className="font-display text-xl font-semibold">Seatline</span>
            </Link>
            <div className="flex shrink-0 items-center gap-2">
              {ready && user ? (
                <>
                  <span className="hidden max-w-44 truncate text-sm text-muted-foreground sm:inline">
                    {user.email}
                  </span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    title="Sign out"
                    aria-label="Sign out"
                    onClick={() => void signOut()}
                  >
                    <LogOut aria-hidden="true" />
                  </Button>
                </>
              ) : ready ? (
                <Button asChild variant="outline" size="sm">
                  <Link to="/auth">Sign in</Link>
                </Button>
              ) : (
                <span className="text-xs text-muted-foreground">Checking account</span>
              )}
            </div>
          </div>
          <nav aria-label="Main navigation" className="grid grid-cols-4 gap-1 sm:flex sm:gap-2">
            {navigation.map((item) => {
              const active = pathname === item.to || (item.to !== "/" && pathname.startsWith(item.to));
              const Icon = item.icon;
              return (
                <Button
                  key={item.to}
                  asChild
                  variant={active ? "secondary" : "ghost"}
                  size="sm"
                  className="w-full justify-center px-2 sm:w-auto sm:px-3"
                >
                  <Link to={item.to} aria-current={active ? "page" : undefined}>
                    <Icon aria-hidden="true" />
                    <span>{item.label}</span>
                  </Link>
                </Button>
              );
            })}
          </nav>
        </div>
      </header>
      <main className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-6 sm:py-10 lg:px-8">{children}</main>
      <footer className="border-t border-border bg-card">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-5 text-xs text-muted-foreground sm:px-6 lg:px-8">
          <span>Seatline</span>
          <span>Capacity stays fixed. Your seat stays yours.</span>
        </div>
      </footer>
    </div>
  );
}