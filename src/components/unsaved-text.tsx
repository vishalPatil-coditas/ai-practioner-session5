import { ConfirmDialog } from "@/components/confirm-dialog";
import { Button } from "@/components/ui/button";

type Props = { text: string; busy?: boolean; onDiscard: () => void };

/** Text that can no longer be saved here, kept until its writer discards it. */
export function UnsavedText({ text, busy, onDiscard }: Props) {
  return (
    <div className="grid justify-items-start gap-2 rounded-lg bg-muted p-3">
      <p className="font-semibold">Your unsaved text</p>
      <p className="wrap-anywhere whitespace-pre-wrap">{text}</p>
      <ConfirmDialog
        trigger={<Button busy={busy}>Discard</Button>}
        title="Discard your unsaved text?"
        description="The text you typed will be lost."
        confirmLabel="Discard"
        destructive
        onConfirm={async () => onDiscard()}
      />
    </div>
  );
}
