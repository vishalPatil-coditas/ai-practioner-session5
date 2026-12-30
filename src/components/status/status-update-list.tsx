import { LinkedText } from "@/components/linked-text";
import { Timestamp } from "@/components/timestamp";
import type { StatusUpdateView } from "@/lib/status";

/** An update's text as typed, with its web addresses as links. */
export function UpdateBody({ text }: { text: string }) {
  return (
    <p className="wrap-anywhere whitespace-pre-wrap">
      <LinkedText text={text} />
    </p>
  );
}

type Props = {
  /** Listed as given: newest first. */
  updates: StatusUpdateView[];
  /** Shown when there are none. */
  emptyText: string;
};

export function StatusUpdateList({ updates, emptyText }: Props) {
  if (!updates.length) return <p className="text-muted-foreground">{emptyText}</p>;
  return (
    <ul aria-label="Status updates" className="grid gap-3">
      {updates.map((update) => (
        <li key={update.id} className="border-b border-border pb-3 last:border-0 last:pb-0">
          <UpdateBody text={update.body} />
          <p className="wrap-anywhere text-[13px] text-muted-foreground">
            {update.author.name} · <Timestamp value={update.createdAt} />
          </p>
        </li>
      ))}
    </ul>
  );
}
