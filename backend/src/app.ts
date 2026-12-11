import cookieParser from "cookie-parser";
import cors from "cors";
import express, { Express } from "express";
import { config } from "./config/env";
import { ContainerDependencies, buildPgDependencies, createContainer } from "./container";
import { createAuthMiddleware } from "./middleware/authMiddleware";
import { errorHandler } from "./middleware/errorHandler";
import { createApiRouter } from "./routes";

export function createApp(
  customDeps?: ContainerDependencies,
  onBeforeRequest?: () => Promise<void>
): Express {
  const app = express();
  const deps = customDeps ?? buildPgDependencies();
  const container = createContainer(deps);

  const allowedOrigins = config.corsAllowedOrigins;

  app.use(
    cors({
      origin(origin, callback) {
        // Allow requests with no Origin header (desktop app, curl, server-to-server)
        if (!origin) {
          callback(null, true);
          return;
        }
        if (allowedOrigins.includes("*") || allowedOrigins.includes(origin)) {
          callback(null, true);
          return;
        }
        // Support wildcard origin patterns like https://*.vercel.app
        const matched = allowedOrigins.some((pattern) => {
          if (!pattern.includes("*")) return false;
          const regex = new RegExp(
            "^" + pattern.replace(/\./g, "\\.").replace(/\*/g, ".*") + "$"
          );
          return regex.test(origin);
        });
        callback(null, matched);
      },
      credentials: true,
      methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS", "PATCH"],
      allowedHeaders: ["Content-Type", "Authorization", "X-Requested-With", "Accept", "Origin"],
    })
  );

  app.use(express.json({ limit: "10mb", strict: false }));
  app.use(express.urlencoded({ extended: true }));
  app.use(cookieParser());

  if (onBeforeRequest) {
    app.use(async (_req, _res, next) => {
      try {
        await onBeforeRequest();
        next();
      } catch (err) {
        next(err);
      }
    });
  }

  // JWT + guest_id cookie middleware (mirrors Spring AuthFilter)
  app.use(createAuthMiddleware(container.jwtUtils, container.userRepository));

  // Health probe for Vercel / monitoring
  app.get("/api/health", (_req, res) => {
    res.status(200).json({ status: "ok", runtime: "nodejs-typescript" });
  });

  // Mount all API endpoints under /api (matches Vercel Services /api/* rewrite)
  app.use("/api", createApiRouter(container.controllers));

  // Centralized exception handler (mirrors GlobalExceptionHandler)
  app.use(errorHandler);

  return app;
}
