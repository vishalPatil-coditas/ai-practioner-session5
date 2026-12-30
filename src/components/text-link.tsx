import Link from "next/link";
import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

export function TextLink({ className, ...props }: ComponentProps<typeof Link>) {
  return (
    <Link
      className={cn(
        "inline-flex min-h-10 items-center justify-self-start rounded text-primary underline outline-offset-2 focus-visible:outline-2 focus-visible:outline-ring sm:min-h-0",
        className,
      )}
      {...props}
    />
  );
}
