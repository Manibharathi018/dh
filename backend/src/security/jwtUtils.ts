import jwt, { Algorithm, JwtPayload } from "jsonwebtoken";
import { config } from "../config/env";

const FORTY_DAYS_SECONDS = 60 * 60 * 24 * 40;

/**
 * Mirrors JJWT Decoders.BASE64.decode(secretKey) & Keys.hmacShaKeyFor(keyBytes).
 * Falls back to UTF-8 bytes if the configured secret is not valid Base64.
 */
function resolveSigningKeyAndAlgorithm(secret: string): { key: Buffer; algorithm: Algorithm } {
  const base64Regex = /^[A-Za-z0-9+/=]+$/;
  let keyBytes: Buffer;
  if (secret && secret.length % 4 === 0 && base64Regex.test(secret)) {
    const decoded = Buffer.from(secret, "base64");
    keyBytes = decoded.length >= 32 ? decoded : Buffer.from(secret, "utf8");
  } else {
    keyBytes = Buffer.from(secret, "utf8");
  }

  // Match JJWT Keys.hmacShaKeyFor algorithm selection by bit length
  let algorithm: Algorithm = "HS256";
  if (keyBytes.length * 8 >= 512) {
    algorithm = "HS512";
  } else if (keyBytes.length * 8 >= 384) {
    algorithm = "HS384";
  }

  return { key: keyBytes, algorithm };
}

export class JwtUtils {
  private readonly secret: string;

  constructor(secret = config.jwtSecret) {
    this.secret = secret;
  }

  public generateToken(userName: string): string {
    const { key, algorithm } = resolveSigningKeyAndAlgorithm(this.secret);
    return jwt.sign({}, key, {
      subject: userName,
      expiresIn: FORTY_DAYS_SECONDS,
      algorithm,
    });
  }

  public getName(token: string): string {
    const { key } = resolveSigningKeyAndAlgorithm(this.secret);
    const decoded = jwt.verify(token, key) as JwtPayload;
    if (!decoded.sub) {
      throw new Error("JWT subject missing");
    }
    return decoded.sub;
  }

  public validateToken(token: string): boolean {
    try {
      const { key } = resolveSigningKeyAndAlgorithm(this.secret);
      jwt.verify(token, key);
      return true;
    } catch {
      return false;
    }
  }
}
