import type { ReactNode } from "react";

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <main className="mx-auto grid max-w-md gap-4 p-4 sm:pt-16">
      <p className="font-semibold text-muted-foreground">Incident Response</p>
      <div className="grid gap-4 rounded-lg border border-border bg-card p-4 sm:p-6">
        {children}
      </div>
    </main>
  );
}
