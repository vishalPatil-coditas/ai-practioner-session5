"use client";

import { useRouter } from "next/navigation";
import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import { useAnnounce } from "@/components/announcer";
import { createPoller, type LiveStatus } from "./poller";
import { StaleBanner } from "./stale-banner";

type Live = LiveStatus & { checkNow(): void };

const LiveContext = createContext<Live | null>(null);

export function useLive(): Live {
  const live = useContext(LiveContext);
  if (!live) throw new Error("useLive needs a LiveProvider.");
  return live;
}

type Props = {
  /** A route that answers `{ token }`. */
  url: string;
  /** The token the page was rendered with. */
  token: string;
  /** Also checks as soon as the page is shown, for one that Back can restore out of date. */
  checkOnMount?: boolean;
  children: ReactNode;
};

/** Refreshes the server-rendered page when its data changes. Client state is kept. */
export function LiveProvider({ url, token, checkOnMount = false, children }: Props) {
  const router = useRouter();
  const announce = useAnnounce();
  const [status, setStatus] = useState<LiveStatus>(() => ({
    stale: false,
    lastUpdatedAt: new Date(),
  }));
  const shown = useRef(token);
  const refreshAsked = useRef(false);
  const poller = useRef<ReturnType<typeof createPoller>>(null);

  useEffect(() => {
    shown.current = token;
    if (!refreshAsked.current) return;
    refreshAsked.current = false;
    announce("Updated with the latest changes");
  }, [token, announce]);

  useEffect(() => {
    const created = createPoller({
      url,
      token: () => shown.current,
      onChange() {
        refreshAsked.current = true;
        router.refresh();
      },
      onStatus: setStatus,
    });
    poller.current = created;
    if (checkOnMount) created.checkNow();
    return created.stop;
  }, [url, router, checkOnMount]);

  const checkNow = useCallback(() => poller.current?.checkNow(), []);

  return (
    <LiveContext value={{ ...status, checkNow }}>
      {children}
      {status.stale && <StaleBanner lastUpdatedAt={status.lastUpdatedAt} />}
    </LiveContext>
  );
}
