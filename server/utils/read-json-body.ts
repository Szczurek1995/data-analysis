import { createError, getHeader, type H3Event } from "h3";
import { MAX_PAYLOAD_SIZE } from "./validation";

/** Bound the incoming bytes before decoding or parsing the JSON document. */
export async function readLimitedJsonBody(event: H3Event): Promise<unknown> {
  const request = event.node.req;
  const tooLarge = () => createError({ statusCode: 413, statusMessage: "Payload too large. Maximum allowed: 1MB" });
  if (Number(getHeader(event, "content-length")) > MAX_PAYLOAD_SIZE) {
    request.resume();
    throw tooLarge();
  }
  const bytes = await new Promise<Buffer>((resolve, reject) => {
    const chunks: Buffer[] = [];
    let size = 0;
    const cleanup = () => {
      request.off("data", onData);
      request.off("end", onEnd);
      request.off("error", onError);
      request.off("aborted", onAbort);
    };
    const onData = (chunk: Buffer | string) => {
      const buffer = typeof chunk === "string" ? Buffer.from(chunk) : chunk;
      size += buffer.length;
      if (size > MAX_PAYLOAD_SIZE) {
        cleanup();
        // Drain remaining bytes without buffering; do not destroy the response socket.
        request.resume();
        reject(tooLarge());
        return;
      }
      chunks.push(buffer);
    };
    const onEnd = () => { cleanup(); resolve(Buffer.concat(chunks, size)); };
    const onError = () => { cleanup(); reject(createError({ statusCode: 400, statusMessage: "Could not read request body" })); };
    const onAbort = () => onError();
    request.on("data", onData);
    request.on("end", onEnd);
    request.on("error", onError);
    request.on("aborted", onAbort);
    if (request.readableEnded) onEnd();
  });
  try {
    return JSON.parse(bytes.toString("utf8"));
  } catch {
    throw createError({ statusCode: 400, statusMessage: "Invalid JSON body" });
  }
}
