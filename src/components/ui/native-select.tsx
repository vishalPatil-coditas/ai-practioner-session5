import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";
import { controlClass } from "./input";

export function NativeSelect({ className, ...props }: ComponentProps<"select">) {
  // A set height, because WebKit ignores the minimum on its own drop-downs.
  return <select className={cn(controlClass, "h-10", className)} {...props} />;
}
