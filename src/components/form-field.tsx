import { type ComponentProps, type ReactNode, useId } from "react";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";

type FieldProps = { label: string; hint?: ReactNode; error?: string };

type ControlProps = {
  id: string;
  "aria-invalid": true | undefined;
  "aria-describedby": string | undefined;
};

/** A label over a control, with its hint and its message under it. */
function Field({
  label,
  hint,
  error,
  id,
  children,
}: FieldProps & { id?: string; children: (control: ControlProps) => ReactNode }) {
  const generatedId = useId();
  const controlId = id ?? generatedId;
  const describedBy = [hint && `${controlId}-hint`, error && `${controlId}-error`]
    .filter(Boolean)
    .join(" ");

  return (
    <div className="grid gap-1">
      <label htmlFor={controlId} className="font-semibold">
        {label}
      </label>
      {children({
        id: controlId,
        "aria-invalid": error ? true : undefined,
        "aria-describedby": describedBy || undefined,
      })}
      {hint && (
        <p id={`${controlId}-hint`} className="text-[13px] text-muted-foreground">
          {hint}
        </p>
      )}
      {error && (
        <p
          id={`${controlId}-error`}
          className="text-[13px] font-semibold text-destructive-foreground"
        >
          {error}
        </p>
      )}
    </div>
  );
}

export function FormField({
  label,
  hint,
  error,
  id,
  ...props
}: ComponentProps<"input"> & FieldProps) {
  return (
    <Field label={label} hint={hint} error={error} id={id}>
      {(control) => <Input {...control} {...props} />}
    </Field>
  );
}

export function SelectField({
  label,
  hint,
  error,
  id,
  ...props
}: ComponentProps<"select"> & FieldProps) {
  return (
    <Field label={label} hint={hint} error={error} id={id}>
      {(control) => <NativeSelect {...control} {...props} />}
    </Field>
  );
}
