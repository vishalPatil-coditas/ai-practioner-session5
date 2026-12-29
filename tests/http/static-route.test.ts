import { expect, it } from "vitest";
import { publicRoute } from "@/server/http/route";

it("answers a route without a dynamic segment, which Next.js gives no params", async () => {
  const handler = publicRoute(async () => Response.json({ ok: true }));
  const context = { params: undefined } as unknown as Parameters<typeof handler>[1];

  const response = await handler(new Request("http://localhost:3000/api/test"), context);

  expect(response.status).toBe(200);
});
