import { initializeAdminUser } from "../src/config/adminInitializer";
import { buildPgDependencies } from "../src/container";
import { createApp } from "../src/app";

const deps = buildPgDependencies();
let adminInitPromise: Promise<void> | null = null;

async function ensureAdminInitialized(): Promise<void> {
  if (!adminInitPromise) {
    adminInitPromise = initializeAdminUser(deps.userRepository).catch((err) => {
      adminInitPromise = null;
      throw err;
    });
  }
  await adminInitPromise;
}

const app = createApp(deps, async () => {
  // Only block on admin seed for auth/admin routes; trigger non-blocking warm-up otherwise
  void ensureAdminInitialized().catch(() => {});
});

export default app;
