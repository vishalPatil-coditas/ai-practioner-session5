"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Button, buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { hasRole, type Role } from "@/server/auth/roles";
import { navItemsFor } from "./nav-items";

export function TopBar({ role }: { role: Role }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  return (
    <header className="border-b border-border bg-card">
      <div className="mx-auto flex max-w-[1200px] flex-wrap items-center gap-x-4 gap-y-2 px-4 py-2">
        <span className="mr-auto font-semibold sm:mr-0">Incident Response</span>
        <Button
          className="order-1 sm:hidden"
          aria-expanded={open}
          aria-controls="main-nav"
          onClick={() => setOpen(!open)}
        >
          Menu
        </Button>
        <nav
          id="main-nav"
          aria-label="Main"
          className={cn(
            "order-2 w-full flex-col sm:order-none sm:flex sm:w-auto sm:flex-row",
            open ? "flex" : "hidden",
          )}
        >
          {navItemsFor(role).map(({ href, label }) => {
            const current = pathname === href || pathname.startsWith(`${href}/`);
            return (
              <Link
                key={href}
                href={href}
                aria-current={current ? "page" : undefined}
                onClick={() => setOpen(false)}
                className="flex min-h-10 items-center rounded-lg px-3 outline-offset-2 hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring aria-[current]:font-semibold aria-[current]:underline"
              >
                {label}
              </Link>
            );
          })}
        </nav>
        {hasRole({ role }, "member") && (
          <Link
            href="/incidents/new"
            className={cn(buttonVariants({ variant: "primary" }), "sm:ml-auto")}
          >
            <span>
              Declare<span className="sr-only sm:not-sr-only"> incident</span>
            </span>
          </Link>
        )}
      </div>
    </header>
  );
}
