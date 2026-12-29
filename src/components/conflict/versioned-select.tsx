"use client";

import { useId, useRef, useState } from "react";
import { useAnnounce } from "@/components/announcer";
import type { ApiResult } from "@/components/api-client";
import { Alert } from "@/components/ui/alert";
import { NativeSelect } from "@/components/ui/native-select";
import { ConflictChoice } from "./conflict-choice";
import { SaveError } from "./save-error";
import { useVersionedSave, type Versioned } from "./use-versioned-save";
import { isSaved, RESOLVED_MESSAGE } from "./versioned-save";

type Props<V extends string | null> = {
  label: string;
  /** For where the label is clear to the eye without being shown. */
  hideLabel?: boolean;
  /** A `null` value is an unfilled choice. */
  options: readonly { value: V; label: string }[];
  current: Versioned<V>;
  send(value: V, version: number): Promise<ApiResult<unknown>>;
  /** The incident's. Lets the control come back if it was reopened before a refresh showed it. */
  revision?: number;
};

/** A drop-down that saves on change and asks before replacing someone else's newer choice. */
export function VersionedSelect<V extends string | null>(props: Props<V>) {
  const { label, options, current, send, revision, hideLabel } = props;
  const id = useId();
  const announce = useAnnounce();
  const selectRef = useRef<HTMLSelectElement>(null);
  const [chosen, setChosen] = useState(current.value);
  const versioned = useVersionedSave<V>({
    current,
    revision,
    async send(value, version) {
      const result = await send(value, version);
      if (isSaved(result, value)) announce("Saved");
      return result;
    },
  });
  const { state, latest } = versioned;
  const shown = state.kind === "saving" ? chosen : latest.value;
  const labelOf = (value: V) =>
    options.find((option) => option.value === value)?.label ?? "another value";

  if (state.kind === "resolved") {
    return (
      <div className="grid gap-2">
        <p>
          <span className="font-semibold">{label}:</span> {labelOf(latest.value)}
        </p>
        <Alert variant="warning">{RESOLVED_MESSAGE}</Alert>
      </div>
    );
  }

  function choose(raw: string) {
    const option = options.find((item) => (item.value ?? "") === raw);
    if (!option || state.kind === "saving") return;
    setChosen(option.value);
    void versioned.save(option.value);
  }

  /** The button pressed is about to go, so focus moves back to the drop-down. */
  function thenFocus(action: () => unknown) {
    void action();
    selectRef.current?.focus();
  }

  return (
    <div className="grid gap-2">
      <div className="grid gap-1">
        <label htmlFor={id} className={hideLabel ? "sr-only" : "font-semibold"}>
          {label}
        </label>
        <NativeSelect
          id={id}
          ref={selectRef}
          value={shown ?? ""}
          aria-busy={state.kind === "saving" || undefined}
          onFocus={() => versioned.begin()}
          onPointerDown={() => versioned.begin()}
          // A focused drop-down is opened again by key, with neither of the above.
          onKeyDown={() => versioned.begin()}
          onChange={(event) => choose(event.target.value)}
        >
          {/* Never show another choice as selected when the value is not in the list. */}
          {!options.some((option) => option.value === shown) && (
            <option value={shown ?? ""}>{labelOf(shown)}</option>
          )}
          {options.map((option) => (
            <option key={option.value ?? ""} value={option.value ?? ""}>
              {option.label}
            </option>
          ))}
        </NativeSelect>
      </div>
      {state.kind === "conflict" && (
        <ConflictChoice
          theirs={labelOf(state.theirs.value)}
          mine={labelOf(state.mine)}
          onUseMine={() => thenFocus(versioned.useMine)}
          onKeepTheirs={() => thenFocus(versioned.keepTheirs)}
        />
      )}
      {state.kind === "error" && (
        <SaveError
          mine={labelOf(state.mine)}
          message={state.message}
          onRetry={state.retryable ? () => thenFocus(versioned.retry) : undefined}
        />
      )}
    </div>
  );
}
