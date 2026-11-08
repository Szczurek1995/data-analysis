// Keep the production server private even if an old .env has no NITRO_HOST.
process.env.NITRO_HOST = "127.0.0.1";
// Apply .env key changes at startup, including when the production build predates them.
for (const [source, target] of [["GEMINI_API_KEY", "NUXT_GOOGLE_API_KEY"], ["OPENAI_API_KEY", "NUXT_OPENAI_API_KEY"]]) {
  if (process.env[source] !== undefined && process.env[target] === undefined) process.env[target] = process.env[source];
}
await import("../.output/server/index.mjs");
