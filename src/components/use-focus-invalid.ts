import { useEffect, useRef } from "react";

/** Moves focus to the form's first invalid field whenever new field errors arrive. */
export function useFocusInvalid(fields: Record<string, string>) {
  const formRef = useRef<HTMLFormElement>(null);
  useEffect(() => {
    formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
  }, [fields]);
  return formRef;
}
