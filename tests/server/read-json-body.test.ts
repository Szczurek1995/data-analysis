import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createServer } from "node:http";
import { createApp, eventHandler, toNodeListener } from "h3";
import { readLimitedJsonBody } from "../../server/utils/read-json-body";
import { MAX_PAYLOAD_SIZE } from "../../server/utils/validation";

const app = createApp();
app.use(eventHandler(readLimitedJsonBody));
const server = createServer(toNodeListener(app));
let url: string;
beforeAll(async () => {
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const address = server.address();
  if (!address || typeof address === "string") throw new Error("No test port");
  url = `http://127.0.0.1:${address.port}`;
});
afterAll(async () => { server.closeAllConnections(); await new Promise<void>((resolve) => server.close(() => resolve())); });
const post = (body: string) => fetch(url, { method: "POST", body, headers: { "Content-Type": "application/json" } });

describe("Bounded JSON reader", () => {
  it("accepts exactly the byte limit with multibyte content", async () => {
    const body = JSON.stringify({ text: "ą".repeat(100) });
    const padded = body + " ".repeat(MAX_PAYLOAD_SIZE - Buffer.byteLength(body));
    const response = await post(padded);
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ text: "ą".repeat(100) });
  });
  it("rejects multibyte JSON even when character count is below the limit", async () => {
    const body = JSON.stringify({ text: "ą".repeat(500_000) });
    expect(body.length).toBeLessThan(MAX_PAYLOAD_SIZE);
    expect((await post(body)).status).toBe(413);
  });
  it("rejects oversized malformed JSON before parsing", async () => {
    expect((await post("x".repeat(MAX_PAYLOAD_SIZE + 1))).status).toBe(413);
    expect((await post("{invalid")).status).toBe(400);
  });
  it("enforces the limit on chunked requests without Content-Length", async () => {
    const stream = new ReadableStream({ start(controller) {
      controller.enqueue(new TextEncoder().encode(" ".repeat(600_000)));
      controller.enqueue(new TextEncoder().encode(" ".repeat(400_001)));
      controller.close();
    } });
    const response = await fetch(url, { method: "POST", body: stream, duplex: "half" } as RequestInit & { duplex: string });
    expect(response.status).toBe(413);
  });
});
