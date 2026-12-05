import { initializeAdminUser } from "../src/config/adminInitializer";
import { buildPgDependencies } from "../src/container";
import { createApp } from "../src/app";

const deps = buildPgDependencies();
let adminInitialized = false;

async function ensureAdminInitialized(): Promise<void> {
  if (!adminInitialized) {
    adminInitialized = true;
    await initializeAdminUser(deps.userRepository);
  }
}

const app = createApp(deps, ensureAdminInitialized);

export default app;
