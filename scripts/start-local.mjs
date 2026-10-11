// Keep the production server private even if an old .env has no NITRO_HOST.
process.env.NITRO_HOST = "127.0.0.1";
await import("../.output/server/index.mjs");
