import express from "express";
import app from "./app";
import { logger } from "./lib/logger";
import { createDiscordClient } from "./bot/client";

const rawPort = process.env["PORT"];

if (!rawPort) {
  throw new Error(
    "PORT environment variable is required but was not provided.",
  );
}

const port = Number(rawPort);

if (Number.isNaN(port) || port <= 0) {
  throw new Error(`Invalid PORT value: "${rawPort}"`);
}

app.listen(port, (err) => {
  if (err) {
    logger.error({ err }, "Error listening on port");
    process.exit(1);
  }

  logger.info({ port }, "Server listening");
});

// Keep-alive server for UptimeRobot
const keepAlive = express();
keepAlive.get("/", (req, res) => {
  res.status(200).send("OK");
});
keepAlive.listen(3000, () => {
  logger.info("Keep-alive server listening on port 3000");
});

// Start Discord bot
createDiscordClient();
