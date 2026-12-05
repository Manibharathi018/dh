import bcrypt from "bcryptjs";

const SALT_ROUNDS = 10;

export class PasswordEncoder {
  public async encode(rawPassword: string): Promise<string> {
    return bcrypt.hash(rawPassword, SALT_ROUNDS);
  }

  public async matches(rawPassword: string, encodedPassword: string): Promise<boolean> {
    if (!rawPassword || !encodedPassword) {
      return false;
    }
    // Spring Security BCryptPasswordEncoder uses $2a$ / $2b$ / $2y$; bcryptjs supports all of them
    return bcrypt.compare(rawPassword, encodedPassword);
  }
}
