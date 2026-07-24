import http from "http";
import { createApp } from "./app";
import { config } from "./config";
import { createSocketServer } from "./sockets";
import { prisma } from "./lib/prisma";

async function main() {
  const app = createApp();
  const server = http.createServer(app);
  createSocketServer(server);

  // Verify DB connection early
  try {
    await prisma.$connect();
    console.log("✓ MySQL connected");
  } catch (err) {
    console.error("✗ MySQL connection failed — check DATABASE_URL", err);
    if (config.isProd) process.exit(1);
  }

  server.listen(config.port, () => {
    console.log(`AnonConnect API listening on :${config.port}`);
    console.log(`CORS origin: ${config.frontendUrl}`);
  });

  const shutdown = async () => {
    console.log("Shutting down...");
    server.close();
    await prisma.$disconnect();
    process.exit(0);
  };
  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
