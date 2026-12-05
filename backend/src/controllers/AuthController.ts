import { NextFunction, Request, Response } from "express";
import { config } from "../config/env";
import {
  forgotPasswordSchema,
  loginSchema,
  signUpSchema,
  verifyEmailSchema,
} from "../dto";
import { getGuestIdFromRequest } from "../middleware/authMiddleware";
import { AuthService } from "../services/AuthService";
import { parseRequiredStringQuery } from "./requestHelpers";

export class AuthController {
  constructor(private readonly authService: AuthService) {}

  private setJwtCookie(res: Response, token: string): void {
    res.cookie("jwt_token", token, {
      httpOnly: true,
      path: "/",
      maxAge: 1000 * 60 * 60 * 24 * 90, // 90 days matching Spring Boot
      secure: config.isProduction,
      sameSite: config.isProduction ? "none" : "lax",
    });
  }

  public registerUser = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const dto = signUpSchema.parse(req.body);
      const guestId = getGuestIdFromRequest(req);
      const { user, token } = await this.authService.registerUser(dto, guestId);
      this.setJwtCookie(res, token);
      res.status(200).json(user);
    } catch (err) {
      next(err);
    }
  };

  public login = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const dto = loginSchema.parse(req.body);
      const guestId = getGuestIdFromRequest(req);
      const { user, token } = await this.authService.login(dto, guestId);
      this.setJwtCookie(res, token);
      res.status(200).json(user);
    } catch (err) {
      next(err);
    }
  };

  public logout = async (_req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      res.cookie("jwt_token", "", {
        httpOnly: true,
        path: "/",
        maxAge: 0,
        secure: config.isProduction,
        sameSite: config.isProduction ? "none" : "lax",
      });
      res.status(200).send();
    } catch (err) {
      next(err);
    }
  };

  public forgotPasswordEmail = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const email = parseRequiredStringQuery(req.query.email, "email");
      await this.authService.forgotPasswordEmail(email);
      res.status(200).send();
    } catch (err) {
      next(err);
    }
  };

  public resetPassword = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const dto = forgotPasswordSchema.parse(req.body);
      await this.authService.resetPassword(dto);
      res.status(200).send();
    } catch (err) {
      next(err);
    }
  };

  public getCurrentUser = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const user = await this.authService.getCurrentUser(req.user?.userName);
      res.status(200).json(user);
    } catch (err) {
      next(err);
    }
  };

  public verifyEmailOTP = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const dto = verifyEmailSchema.parse(req.body);
      await this.authService.verifyEmailOTP(dto);
      res.status(200).send();
    } catch (err) {
      next(err);
    }
  };

  public resendVerifyEmailOTP = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const email = parseRequiredStringQuery(req.query.email, "email");
      await this.authService.resendVerifyEmailOTP(email);
      res.status(200).send();
    } catch (err) {
      next(err);
    }
  };

  public sendVerificationMail = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const email = parseRequiredStringQuery(req.query.email, "email");
      await this.authService.sendVerificationMail(email);
      res.status(200).send();
    } catch (err) {
      next(err);
    }
  };
}
