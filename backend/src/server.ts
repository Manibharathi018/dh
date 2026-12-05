import { initializeAdminUser } from "./config/adminInitializer";
import { config } from "./config/env";
import { buildPgDependencies } from "./container";
import { createApp } from "./app";

async function startServer() {
  const deps = buildPgDependencies();
  await initializeAdminUser(deps.userRepository);

  const app = createApp(deps);
  app.listen(config.port, () => {
    console.log(`[SERVER] TypeScript Ecommerce Backend running on port ${config.port}`);
  });
}

startServer().catch((err) => {
  console.error("[SERVER] Failed to start:", err);
  process.exit(1);
});
