"use client";

import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";

type Props = {
  mine: string;
  message: string;
  /** Left out when sending the same again cannot work. */
  onRetry?: () => void;
};

/** A choice that was not saved. */
export function SaveError({ mine, message, onRetry }: Props) {
  return (
    <Alert>
      <p className="wrap-anywhere">
        Could not save {mine}. {message}
      </p>
      {onRetry && (
        <Button className="mt-2" onClick={onRetry}>
          Retry
        </Button>
      )}
    </Alert>
  );
}
