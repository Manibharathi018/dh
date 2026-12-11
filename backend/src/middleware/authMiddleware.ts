import crypto from "crypto";
import { NextFunction, Request, Response } from "express";
import { Role } from "../enums";
import { IUserRepository } from "../repositories/interfaces";
import { JwtUtils } from "../security/jwtUtils";
import { config } from "../config/env";

export interface AuthenticatedPrincipal {
  id: number;
  userName: string;
  role: Role;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthenticatedPrincipal;
      generatedGuestId?: string;
    }
  }
}

export function extractJwtToken(req: Request): string | null {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith("Bearer ")) {
    return authHeader.slice(7).trim();
  }
  const cookieToken = req.cookies?.jwt_token;
  if (cookieToken && typeof cookieToken === "string") {
    return cookieToken;
  }
  return null;
}

export function getGuestIdFromRequest(req: Request): string | null {
  if (req.generatedGuestId) {
    return req.generatedGuestId;
  }
  const cookieGuestId = req.cookies?.guest_id;
  if (cookieGuestId && typeof cookieGuestId === "string") {
    return cookieGuestId;
  }
  return null;
}

export function createAuthMiddleware(jwtUtils: JwtUtils, userRepository: IUserRepository) {
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const token = extractJwtToken(req);

      if (token && jwtUtils.validateToken(token)) {
        try {
          const userName = jwtUtils.getName(token);
          const user = await userRepository.findByUserName(userName);
          if (user) {
            req.user = {
              id: user.id,
              userName: user.userName,
              role: user.role || Role.USER,
            };
          }
        } catch {
          req.user = undefined;
        }
      }

      // Only mint a guest_id cookie for non-GET requests or cart routes so public GETs stay CDN-cacheable
      const needsGuestCookie =
        req.path.startsWith("/api/cart") ||
        req.path.startsWith("/cart") ||
        (req.method !== "GET" && req.method !== "HEAD" && req.method !== "OPTIONS");

      if (!req.user && needsGuestCookie) {
        const existingGuestId = getGuestIdFromRequest(req);
        if (!existingGuestId) {
          const guestId = crypto.randomUUID();
          res.cookie("guest_id", guestId, {
            httpOnly: true,
            path: "/",
            maxAge: 1000 * 60 * 60 * 24 * 30, // 30 days
            sameSite: config.isProduction ? "none" : "lax",
            secure: config.isProduction,
          });
          req.generatedGuestId = guestId;
        }
      }

      next();
    } catch (error) {
      next(error);
    }
  };
}
