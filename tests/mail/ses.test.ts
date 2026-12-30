import { SESv2Client } from "@aws-sdk/client-sesv2";
import { createServer, Socket, type AddressInfo } from "node:net";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { getMailer } from "@/server/mail/mailer";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

it("sends plain text through SES when MAIL_TRANSPORT is ses", async () => {
  vi.stubEnv("MAIL_TRANSPORT", "ses");
  vi.stubEnv("AWS_REGION", "ap-south-1");
  const send = vi.spyOn(SESv2Client.prototype, "send").mockImplementation(async () => ({}));

  await getMailer().send({ to: "sam@example.com", subject: "Hello", text: "Body" });

  expect(send.mock.calls[0]![0].input).toEqual({
    FromEmailAddress: process.env.MAIL_FROM,
    Destination: { ToAddresses: ["sam@example.com"] },
    Content: {
      Simple: {
        Subject: { Data: "Hello", Charset: "UTF-8" },
        Body: { Text: { Data: "Body", Charset: "UTF-8" } },
      },
    },
  });
});

it("names UTF-8 for text outside ASCII, which SES would otherwise garble", async () => {
  vi.stubEnv("MAIL_TRANSPORT", "ses");
  vi.stubEnv("AWS_REGION", "ap-south-1");
  const send = vi.spyOn(SESv2Client.prototype, "send").mockImplementation(async () => ({}));
  const subject = "[SEV1] Zahlung – schlägt fehl: status update";
  const text = "We’re rolling back 🚧";

  await getMailer().send({ to: "sam@example.com", subject, text });

  expect(send.mock.calls[0]![0].input).toMatchObject({
    Content: {
      Simple: {
        Subject: { Data: subject, Charset: "UTF-8" },
        Body: { Text: { Data: text, Charset: "UTF-8" } },
      },
    },
  });
});

describe("a stalled SES request", () => {
  /** What the stand-in writes back before going quiet. */
  let reply = "";
  const sockets: Socket[] = [];
  const server = createServer((socket) => {
    sockets.push(socket);
    socket.on("error", () => {});
    socket.once("data", () => socket.write(reply));
  });

  beforeAll(() => new Promise<void>((resolve) => void server.listen(0, "127.0.0.1", resolve)));
  afterAll(() => {
    for (const socket of sockets) socket.destroy();
    server.close();
  });

  function send() {
    vi.stubEnv("MAIL_TRANSPORT", "ses");
    vi.stubEnv("AWS_REGION", "ap-south-1");
    vi.stubEnv("AWS_ACCESS_KEY_ID", "test");
    vi.stubEnv("AWS_SECRET_ACCESS_KEY", "test");
    const { port } = server.address() as AddressInfo;
    vi.stubEnv("AWS_ENDPOINT_URL_SESV2", `http://127.0.0.1:${port}`);
    return getMailer().send({ to: "sam@example.com", subject: "Hello", text: "Body" });
  }

  /** Runs the adapter's 10 second timers, and the SDK's 3 second wait to set one, early. */
  function shortenTimers(shorter: Record<number, number>) {
    const realSetTimeout = globalThis.setTimeout;
    vi.spyOn(globalThis, "setTimeout").mockImplementation(((run: () => void, ms: number) =>
      realSetTimeout(run, shorter[ms] ?? ms)) as typeof setTimeout);
  }

  it("is abandoned when SES never answers", async () => {
    reply = "";
    shortenTimers({ 10_000: 200 });

    await expect(send()).rejects.toMatchObject({ name: "TimeoutError" });
  });

  it("is abandoned when SES stops part way through its answer", async () => {
    reply = "HTTP/1.1 200 OK\r\ncontent-type: application/json\r\ncontent-length: 40\r\n\r\n{";
    shortenTimers({ 3_000: 10 });
    const realSocketTimeout = Socket.prototype.setTimeout;
    vi.spyOn(Socket.prototype, "setTimeout").mockImplementation(function (this: Socket, ms, run) {
      return realSocketTimeout.call(this, ms === 10_000 ? 200 : ms, run);
    });

    await expect(send()).rejects.toMatchObject({ name: "TimeoutError" });
  });
});
