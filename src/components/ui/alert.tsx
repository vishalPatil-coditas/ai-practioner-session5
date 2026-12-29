import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

const styles = {
  error: "bg-destructive text-destructive-foreground",
  warning: "bg-warning text-warning-foreground",
  info: "bg-muted text-foreground",
};

/** Errors are announced at once, the others politely. */
export function Alert({
  variant = "error",
  children,
}: {
  variant?: keyof typeof styles;
  children: ReactNode;
}) {
  return (
    <div
      role={variant === "error" ? "alert" : "status"}
      className={cn("rounded-lg px-3 py-2", styles[variant])}
    >
      {children}
    </div>
  );
}
