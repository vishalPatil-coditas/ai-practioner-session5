"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useEffectEvent, useRef, useState } from "react";
import { apiFetch } from "@/components/api-client";
import { FormField, SelectField } from "@/components/form-field";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { type FilterValues, incidentsPath, NO_FILTERS } from "./filter-values";

const TYPING_PAUSE_MS = 300;

/**
 * The search and filters of the incidents list. They live in the address, so the lists are
 * rendered by the server and survive reload, Back and the automatic refresh.
 */
export function FilterBar({ applied }: { applied: FilterValues }) {
  const router = useRouter();
  const path = incidentsPath(applied);
  // `asked` holds the addresses we went to whose results have not arrived. `left` counts the
  // times the address changed under us, by Back or a link.
  const [state, setState] = useState({
    values: applied,
    path,
    asked: [] as string[],
    left: 0,
    error: "",
  });
  const controls = useRef<HTMLElement>(null);
  const search = useRef<HTMLInputElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const latest = useRef(0);
  const { values, error } = state;

  if (path !== state.path) {
    const index = state.asked.indexOf(path);
    setState(
      index >= 0
        ? { ...state, path, asked: state.asked.slice(index + 1) }
        : { values: applied, path, asked: [], left: state.left + 1, error: "" },
    );
  }

  /** Drops the search that is waiting or being sent. */
  const cancel = useCallback(() => {
    clearTimeout(timer.current);
    latest.current++;
  }, []);
  // It belongs to the address that was left, or to a screen that is gone.
  useEffect(() => cancel, [state.left, cancel]);

  // Following a link during the pause must not be undone by the search that was waiting. A link
  // to the list may lead to where we already are, so the controls are put back here.
  const followLink = useEffectEvent((link: HTMLAnchorElement) => {
    cancel();
    if (link.pathname !== "/incidents") return;
    setState((now) => ({ ...now, values: applied, asked: [], error: "" }));
  });
  useEffect(() => {
    function onClick(event: MouseEvent) {
      const elsewhere = event.metaKey || event.ctrlKey || event.shiftKey;
      const link = (event.target as Element).closest("a");
      if (!elsewhere && link) followLink(link);
    }
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, []);

  async function apply(next: FilterValues) {
    cancel();
    const sent = latest.current;
    const target = incidentsPath(next);
    // Next.js answers a failed navigation with a full page load, which would lose what is on
    // screen, so the server is tried first. If the session has ended, sign-in returns to what
    // was asked for.
    const result = await apiFetch(
      "/api/incidents/revision",
      { cache: "no-store" },
      undefined,
      target,
    );
    if (sent !== latest.current) return false;
    const error = result.ok ? "" : result.message;
    setState((now) => ({ ...now, error }));
    if (error) return false;

    setState((now) => {
      // Going to where we are drops what is on the way, so nothing more will arrive.
      if (target === now.path) return { ...now, asked: [] };
      return target === now.asked.at(-1) ? now : { ...now, asked: [...now.asked, target] };
    });
    router.replace(target, { scroll: false });
    return true;
  }

  function change(next: FilterValues, pause = 0) {
    setState((now) => ({ ...now, values: next }));
    cancel();
    if (pause) timer.current = setTimeout(() => void apply(next), pause);
    else void apply(next);
  }

  // Keeps what was typed or chosen before the page's script was ready.
  const adoptUsed = useEffectEvent(() => {
    const shown = controls.current!.querySelectorAll<HTMLInputElement>("input, select");
    const used = Object.fromEntries(
      Array.from(shown, ({ name, value }) => [name, value]),
    ) as FilterValues;
    if (incidentsPath(used) !== path) change(used, TYPING_PAUSE_MS);
  });
  useEffect(() => adoptUsed(), []);

  async function retry() {
    // The button goes away with the message, so focus moves to the search box.
    if (await apply(values)) search.current?.focus();
  }

  function clear() {
    change(NO_FILTERS);
    search.current?.focus();
  }

  return (
    <search ref={controls} className="grid gap-3 rounded-lg border border-border bg-card p-3">
      <div className="grid gap-3 sm:grid-cols-2 sm:items-end lg:grid-flow-col lg:grid-cols-[2fr_1fr_1fr_1fr]">
        <FormField
          ref={search}
          name="q"
          label="Search title"
          type="search"
          maxLength={150}
          autoComplete="off"
          value={values.q}
          onChange={(event) => change({ ...values, q: event.target.value }, TYPING_PAUSE_MS)}
        />
        <SelectField
          name="status"
          label="Status"
          value={values.status}
          onChange={(event) => change({ ...values, status: event.target.value })}
        >
          <option value="">All</option>
          <option value="open">Open</option>
          <option value="resolved">Resolved</option>
        </SelectField>
        <SelectField
          name="severity"
          label="Severity"
          value={values.severity}
          onChange={(event) => change({ ...values, severity: event.target.value })}
        >
          <option value="">All</option>
          {["SEV1", "SEV2", "SEV3"].map((level) => (
            <option key={level}>{level}</option>
          ))}
        </SelectField>
        <SelectField
          name="practice"
          label="Type"
          value={values.practice}
          onChange={(event) => change({ ...values, practice: event.target.value })}
        >
          <option value="">All</option>
          <option value="false">Real</option>
          <option value="true">Practice</option>
        </SelectField>
        {Object.values(values).some(Boolean) && (
          <Button onClick={clear} className="sm:justify-self-start">
            Clear
          </Button>
        )}
      </div>
      {error && (
        <Alert>
          <p>{error}</p>
          <Button className="mt-2" onClick={retry}>
            Retry
          </Button>
        </Alert>
      )}
    </search>
  );
}
