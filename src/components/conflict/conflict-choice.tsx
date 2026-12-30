"use client";

import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";

type Props = { theirs: string; mine: string; onUseMine(): void; onKeepTheirs(): void };

export function ConflictChoice({ theirs, mine, onUseMine, onKeepTheirs }: Props) {
  return (
    <Alert variant="warning">
      <p className="wrap-anywhere">
        Someone else changed this to {theirs}. You chose {mine}.
      </p>
      <div className="mt-2 flex flex-wrap gap-2">
        <Button variant="primary" onClick={onUseMine}>
          Use mine
        </Button>
        <Button onClick={onKeepTheirs}>Keep theirs</Button>
      </div>
    </Alert>
  );
}
