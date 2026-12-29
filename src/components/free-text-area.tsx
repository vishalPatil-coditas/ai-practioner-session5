import { type ComponentProps, type ReactNode, useId } from "react";
import { Alert } from "@/components/ui/alert";
import { controlClass } from "@/components/ui/input";
import { cn } from "@/lib/utils";

/** On its own, for free text typed outside `FreeTextArea`. Link it with `aria-describedby`. */
export function SecretsWarning({ id }: { id?: string }) {
  return (
    <span
      id={id}
      className="block rounded-lg bg-warning px-3 py-1 text-[13px] text-warning-foreground"
    >
      Do not paste passwords, keys or customer data.
    </span>
  );
}

type Props = ComponentProps<"textarea"> & {
  /** Left out when something else on screen names the box, through `aria-labelledby`. */
  label?: string;
  error?: ReactNode;
  /** Whether the text itself is wrong. Defaults to whether there is an error. */
  invalid?: boolean;
};

/** A textarea with the secrets warning, and any error, under it. */
export function FreeTextArea({
  label,
  error,
  invalid = Boolean(error),
  id,
  className,
  "aria-describedby": callerDescribedBy,
  ...props
}: Props) {
  const generatedId = useId();
  const controlId = id ?? generatedId;
  const describedBy = [
    `${controlId}-warning`,
    error && `${controlId}-error`,
    callerDescribedBy,
  ].filter(Boolean);

  return (
    <div className="grid gap-1">
      {label && (
        <label htmlFor={controlId} className="font-semibold">
          {label}
        </label>
      )}
      <textarea
        id={controlId}
        className={cn(controlClass, "min-h-20", className)}
        rows={3}
        aria-invalid={invalid || undefined}
        aria-describedby={describedBy.join(" ")}
        {...props}
      />
      <SecretsWarning id={`${controlId}-warning`} />
      {error && (
        <div id={`${controlId}-error`}>
          <Alert>{error}</Alert>
        </div>
      )}
    </div>
  );
}
