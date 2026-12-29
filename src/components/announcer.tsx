"use client";

import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";

const VISIBLE_MS = 4000;

const AnnouncerContext = createContext<(message: string) => void>(() => {});

/** Returns a function that shows a short message such as "Saved" and announces it politely. */
export const useAnnounce = () => useContext(AnnouncerContext);

export function Announcer({ children }: { children: ReactNode }) {
  const [message, setMessage] = useState("");
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const announce = useCallback((text: string) => {
    clearTimeout(timer.current);
    setMessage(text);
    timer.current = setTimeout(() => setMessage(""), VISIBLE_MS);
  }, []);
  useEffect(() => () => clearTimeout(timer.current), []);

  return (
    <AnnouncerContext value={announce}>
      {children}
      <div
        role="status"
        className="pointer-events-none fixed inset-x-4 bottom-4 z-50 flex justify-center"
      >
        {message && (
          <span className="rounded-lg bg-foreground px-4 py-2 text-background">{message}</span>
        )}
      </div>
    </AnnouncerContext>
  );
}
