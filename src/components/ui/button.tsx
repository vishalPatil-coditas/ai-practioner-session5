import { cva, type VariantProps } from "class-variance-authority";
import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

export const buttonVariants = cva(
  "inline-flex min-h-10 cursor-pointer items-center justify-center gap-2 rounded-lg border px-4 py-1.5 font-semibold no-underline outline-offset-2 focus-visible:outline-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:opacity-60 aria-busy:cursor-progress",
  {
    variants: {
      variant: {
        primary: "border-transparent bg-primary text-primary-foreground hover:opacity-90",
        secondary: "border-input bg-card text-foreground hover:bg-muted",
        destructive:
          "border-destructive-foreground bg-destructive text-destructive-foreground hover:opacity-90",
      },
    },
    defaultVariants: { variant: "secondary" },
  },
);

type Props = ComponentProps<"button"> & VariantProps<typeof buttonVariants> & { busy?: boolean };

/** `busy` blocks a second click while keeping the button focusable. */
export function Button({ className, variant, busy = false, onClick, type, ...props }: Props) {
  return (
    <button
      type={type ?? "button"}
      className={cn(buttonVariants({ variant }), busy && "opacity-60", className)}
      aria-busy={busy || undefined}
      aria-disabled={busy || undefined}
      onClick={busy ? (event) => event.preventDefault() : onClick}
      {...props}
    />
  );
}
