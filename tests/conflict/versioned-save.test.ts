import { describe, expect, it, vi } from "vitest";
import type { ApiResult } from "@/components/api-client";
import {
  createVersionedSave,
  newest,
  type Snapshot,
  type Versioned,
} from "@/components/conflict/versioned-save";
import { conflicted, failed, offline, saved } from "../helpers/browser";

function setUp(value = "SEV3", version = 3) {
  const send = vi.fn<(value: string, version: number) => Promise<ApiResult<unknown>>>();
  let snapshot: Snapshot<string> = { state: { kind: "idle" }, newer: null };
  const onChange = (next: Snapshot<string>) => (snapshot = next);
  let current: Versioned<string> = { value, version };
  const item = createVersionedSave<string>({ current, send, onChange });

  return {
    item,
    send,
    state: () => snapshot.state,
    latest: () => newest(current, snapshot.newer),
    /** The page refreshes. */
    refresh(next: string, at: number) {
      current = { value: next, version: at };
      item.update({ current, send, onChange });
    },
    sent: () => send.mock.calls,
  };
}

describe("versioned save", () => {
  it("F03-TC14 carries the version on screen when the user began", async () => {
    const t = setUp();
    t.send.mockResolvedValue(saved);
    t.item.begin();
    t.refresh("SEV2", 4);
    await t.item.save("SEV1");
    expect(t.sent()).toEqual([["SEV1", 3]]);
  });

  it("F03-TC14 carries the version on screen when nothing was begun", async () => {
    const t = setUp();
    t.send.mockResolvedValue(saved);
    t.refresh("SEV2", 4);
    await t.item.save("SEV1");
    expect(t.sent()).toEqual([["SEV1", 4]]);
  });

  it("F03-TC10 shows a saved value at once and builds the next save on it", async () => {
    const t = setUp();
    t.send.mockResolvedValue(saved);
    await t.item.save("SEV1");
    expect(t.state()).toEqual({ kind: "saved" });
    expect(t.latest()).toEqual({ value: "SEV1", version: 4 });

    // Saved again before the page has refreshed: no false conflict with ourselves.
    t.item.begin();
    await t.item.save("SEV2");
    expect(t.sent()[1]).toEqual(["SEV2", 4]);
  });

  it("F03-TC10 does not raise the version for a value that was already saved", async () => {
    const t = setUp();
    t.send.mockResolvedValue(saved);
    await t.item.save("SEV3");
    expect(t.latest()).toEqual({ value: "SEV3", version: 3 });
  });

  it("F03-TC10 sends nothing more until the user chooses, then uses the newer version", async () => {
    const t = setUp();
    t.send.mockResolvedValueOnce(conflicted("SEV2", 4)).mockResolvedValue(saved);
    await t.item.save("SEV1");
    expect(t.state()).toEqual({
      kind: "conflict",
      theirs: { value: "SEV2", version: 4 },
      mine: "SEV1",
    });
    await t.item.retry();
    expect(t.sent()).toHaveLength(1);

    await t.item.useMine();
    expect(t.sent()[1]).toEqual(["SEV1", 4]);
    expect(t.state()).toEqual({ kind: "saved" });
    expect(t.latest()).toEqual({ value: "SEV1", version: 5 });
  });

  it("F03-TC11 keeping theirs sends nothing", async () => {
    const t = setUp();
    t.send.mockResolvedValue(conflicted("SEV2", 4));
    await t.item.save("SEV1");
    t.item.keepTheirs();

    expect(t.sent()).toHaveLength(1);
    expect(t.state()).toEqual({ kind: "idle" });
    expect(t.latest()).toEqual({ value: "SEV2", version: 4 });
  });

  it("F03-TC11 shows the choice again when there is a second conflict", async () => {
    const t = setUp();
    t.send.mockResolvedValueOnce(conflicted("SEV2", 4)).mockResolvedValue(conflicted("SEV3", 5));
    await t.item.save("SEV1");
    await t.item.useMine();
    expect(t.state()).toMatchObject({ kind: "conflict", theirs: { version: 5 }, mine: "SEV1" });

    await t.item.useMine();
    expect(t.sent()[2]).toEqual(["SEV1", 5]);
  });

  it("F03-TC11 a later refresh does not move the version a choice was made against", async () => {
    const t = setUp();
    t.send.mockResolvedValue(conflicted("SEV2", 4));
    await t.item.save("SEV1");
    t.refresh("SEV3", 5);
    t.item.begin();
    await t.item.useMine();
    expect(t.sent()[1]).toEqual(["SEV1", 4]);
  });

  it.each([
    ["a network failure", offline, true],
    ["a server error", failed(500, "internal", "Something went wrong."), true],
    ["a role change", failed(403, "forbidden", "Your role can read but not change this."), false],
  ])("F03-TC21 keeps the value after %s", async (_name, result, retryable) => {
    const t = setUp();
    t.send.mockResolvedValueOnce(result).mockResolvedValue(saved);
    await t.item.save("SEV1");
    expect(t.state()).toMatchObject({ kind: "error", mine: "SEV1", retryable });

    await t.item.retry();
    expect(t.sent()[1]).toEqual(["SEV1", 3]);
    expect(t.state()).toEqual({ kind: "saved" });
  });

  it("F03-TC21 gives the field message for a refused value", async () => {
    const t = setUp();
    t.send.mockResolvedValue({
      ok: false,
      status: 422,
      code: "invalid",
      message: "Some of the details are not valid.",
      fields: { leadId: "Choose an active member." },
    });
    await t.item.save("SEV1");
    expect(t.state()).toMatchObject({ message: "Choose an active member.", retryable: false });
  });

  it("F03-TC21 retries Use mine against the version the user accepted", async () => {
    const t = setUp();
    t.send
      .mockResolvedValueOnce(conflicted("SEV2", 4))
      .mockResolvedValueOnce(offline)
      .mockResolvedValue(saved);
    await t.item.save("SEV1");
    await t.item.useMine();
    t.item.begin();
    await t.item.retry();
    expect(t.sent()[2]).toEqual(["SEV1", 4]);
  });

  it("F03-TC22 treats a retry that had already applied as saved", async () => {
    const t = setUp();
    t.send.mockResolvedValueOnce(offline).mockResolvedValue(conflicted("SEV1", 4));
    await t.item.save("SEV1");
    await t.item.retry();
    expect(t.state()).toEqual({ kind: "saved" });
    expect(t.latest()).toEqual({ value: "SEV1", version: 4 });
  });

  it.each([
    ["saved", "SEV1", saved, 4],
    ["already the value", "SEV3", saved, 3],
    ["already applied by an earlier try", "SEV1", conflicted("SEV1", 6), 6],
  ])(
    "F03-TC14 keeps the version of a value %s until the user begins again",
    async (_name, value, result, version) => {
      const t = setUp();
      t.send.mockResolvedValueOnce(result).mockResolvedValue(saved);
      await t.item.save(value);
      t.refresh("SEV2", 9);
      await t.item.save("SEV2");
      expect(t.sent()[1]).toEqual(["SEV2", version]);
    },
  );

  it("F03-TC23 reports a resolved incident", async () => {
    const t = setUp();
    t.send.mockResolvedValue(failed(409, "incident_resolved", "This incident is resolved."));
    await t.item.save("SEV1");
    expect(t.state()).toEqual({ kind: "resolved" });
    await t.item.retry();
    expect(t.sent()).toHaveLength(1);
  });

  it("F03-TC10 ignores a second save or choice while one is in flight", async () => {
    const t = setUp();
    let answer: (result: ApiResult<unknown>) => void = () => {};
    t.send.mockImplementation(() => new Promise((resolve) => (answer = resolve)));
    const first = t.item.save("SEV1");
    await t.item.save("SEV2");
    await t.item.useMine();
    t.item.keepTheirs();
    expect(t.state()).toEqual({ kind: "saving" });
    expect(t.sent()).toHaveLength(1);
    answer(saved);
    await first;
  });
});
