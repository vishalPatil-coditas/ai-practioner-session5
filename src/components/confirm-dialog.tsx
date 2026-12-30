"use client";

import { AlertDialog } from "radix-ui";
import { type ReactNode, useState } from "react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";

type Props = {
  /** The button that opens the dialog. Focus returns to it on close. */
  trigger: ReactNode;
  title: string;
  description: string;
  confirmLabel: string;
  destructive?: boolean;
  /** Anything to choose before confirming. */
  children?: ReactNode;
  onOpen?: () => void;
  onClose?: () => void;
  /** Returns a message to show when it fails; the dialog then stays open. */
  onConfirm: () => Promise<string | void>;
};

export function ConfirmDialog(props: Props) {
  const { trigger, title, description, confirmLabel, destructive = false, onConfirm } = props;
  const { children, onOpen, onClose } = props;
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  function changeOpen(next: boolean) {
    if (busy) return;
    setError("");
    if (next) onOpen?.();
    else onClose?.();
    setOpen(next);
  }

  async function confirm() {
    setBusy(true);
    setError("");
    const failure = await onConfirm();
    setBusy(false);
    if (failure) setError(failure);
    else {
      onClose?.();
      setOpen(false);
    }
  }

  return (
    <AlertDialog.Root open={open} onOpenChange={changeOpen}>
      <AlertDialog.Trigger asChild>{trigger}</AlertDialog.Trigger>
      <AlertDialog.Portal>
        <AlertDialog.Overlay className="fixed inset-0 z-40 bg-black/50" />
        <AlertDialog.Content className="fixed top-1/2 left-1/2 z-50 grid w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 gap-3 rounded-lg border border-border bg-card p-4">
          <AlertDialog.Title className="text-lg font-semibold">{title}</AlertDialog.Title>
          <AlertDialog.Description>{description}</AlertDialog.Description>
          {children}
          {error && <Alert>{error}</Alert>}
          <div className="flex flex-wrap justify-end gap-2">
            <AlertDialog.Cancel asChild>
              <Button>Cancel</Button>
            </AlertDialog.Cancel>
            <Button
              variant={destructive ? "destructive" : "primary"}
              busy={busy}
              onClick={() => void confirm()}
            >
              {confirmLabel}
            </Button>
          </div>
        </AlertDialog.Content>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  );
}
