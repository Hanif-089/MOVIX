import express from "express";
import mongoose from "mongoose";
import { fileURLToPath } from "node:url";
import app from "./app.js";
import connectDB from "./config/db.js";
import {
  authLimiter,
  searchLimiter,
} from "./middlewares/rateLimit.middleware.js";

const frontendPath = fileURLToPath(new URL("../../client/dist/", import.meta.url));
const indexPath = fileURLToPath(new URL("../../client/dist/index.html", import.meta.url));

async function checkReadiness() {
  if (mongoose.connection.readyState !== 1) return false;
  try {
    const response = await fetch("http://127.0.0.1:8001/health", {
      signal: AbortSignal.timeout(1500),
    });
    return response.ok;
  } catch {
    return false;
  }
}

export function createHostedApp(isReady = checkReadiness) {
  const web = express();
  web.set("trust proxy", 1);
  web.get("/healthz", async (req, res) => {
    const ready = await isReady();
    res.status(ready ? 200 : 503).json({ ready });
  });

  web.use(["/api/ai/history", "/api/ai/trending"], (req, res) => {
    res.status(404).json({ success: false, message: "Shared search history is disabled" });
  });
  web.use("/api/auth", authLimiter);
  web.post("/api/ai/search", searchLimiter);

  web.use((req, res, next) => {
    if (req.path === "/api" || req.path.startsWith("/api/")) {
      return app(req, res, () => {
        res.status(404).json({ success: false, message: "API route not found" });
      });
    }
    next();
  });

  web.use(express.static(frontendPath));
  web.get("/{*path}", (req, res) => res.sendFile(indexPath));
  return web;
}

if (import.meta.main) {
  if (!process.env.MONGO_URI || (process.env.JWT_SECRET?.length ?? 0) < 32) {
    throw new Error("Set MONGO_URI and a JWT_SECRET of at least 32 characters");
  }
  await connectDB();
  const port = Number(process.env.PORT || 10000);
  createHostedApp().listen(port, "0.0.0.0", () => {
    console.log(`MOVIX listening on port ${port}`);
  });
}
