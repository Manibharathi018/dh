import { initializeAdminUser } from "../src/config/adminInitializer";
import { buildPgDependencies } from "../src/container";
import { createApp } from "../src/app";

const deps = buildPgDependencies();
const app = createApp(deps);

let adminInitialized = false;
async function ensureAdminInitialized() {
  if (!adminInitialized) {
    adminInitialized = true;
    await initializeAdminUser(deps.userRepository);
  }
}

export default async function handler(req: any, res: any) {
  await ensureAdminInitialized();
  return app(req, res);
}
