import { type ComponentProps, useId } from "react";
import { Input } from "@/components/ui/input";

type Props = ComponentProps<"input"> & { label: string; hint?: string; error?: string };

/** A labelled input with its hint and its message under the field. */
export function FormField({ label, hint, error, id, ...props }: Props) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const describedBy = [hint && `${inputId}-hint`, error && `${inputId}-error`]
    .filter(Boolean)
    .join(" ");

  return (
    <div className="grid gap-1">
      <label htmlFor={inputId} className="font-semibold">
        {label}
      </label>
      <Input
        id={inputId}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy || undefined}
        {...props}
      />
      {hint && (
        <p id={`${inputId}-hint`} className="text-[13px] text-muted-foreground">
          {hint}
        </p>
      )}
      {error && (
        <p
          id={`${inputId}-error`}
          className="text-[13px] font-semibold text-destructive-foreground"
        >
          {error}
        </p>
      )}
    </div>
  );
}
