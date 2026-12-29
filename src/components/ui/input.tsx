import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

export const controlClass =
  "min-h-10 w-full rounded-lg border border-input bg-card px-3 py-1.5 text-base text-foreground outline-offset-2 focus-visible:outline-2 focus-visible:outline-ring aria-invalid:border-destructive-foreground sm:text-[15px]";

export function Input({ className, ...props }: ComponentProps<"input">) {
  return <input className={cn(controlClass, className)} {...props} />;
}
