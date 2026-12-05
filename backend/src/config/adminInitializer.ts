import { config } from "./env";
import { Role } from "../enums";
import { IUserRepository } from "../repositories/interfaces";

/**
 * Equivalent to Spring Boot's AdminUserInitializer CommandLineRunner.
 * Checks if the configured admin email exists and ensures its role is ADMIN.
 */
export async function initializeAdminUser(userRepository: IUserRepository): Promise<void> {
  const adminEmail = config.adminEmail;
  if (!adminEmail) return;

  try {
    const existing = await userRepository.findByUserName(adminEmail);
    if (existing) {
      if (existing.role !== Role.ADMIN) {
        await userRepository.updateRole(existing.id, Role.ADMIN);
        console.log(`[ADMIN INITIALIZER] User ${adminEmail} successfully verified/updated to ADMIN role.`);
      } else {
        console.log(`[ADMIN INITIALIZER] User ${adminEmail} is already an ADMIN.`);
      }
    } else {
      console.warn(`[ADMIN INITIALIZER] WARNING: Admin account '${adminEmail}' was not found in the database.`);
    }
  } catch (err) {
    console.warn("[ADMIN INITIALIZER] Skipped admin check (database may not be reachable yet):", (err as Error).message);
  }
}
