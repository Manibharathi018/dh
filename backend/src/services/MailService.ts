import { createMailTransporter } from "../config/mail";
import { config } from "../config/env";

export interface IMailService {
  sendEmailVerificationOtp(email: string, otp: string): Promise<void>;
  sendForgotPasswordOtp(email: string, otp: string): Promise<void>;
}

export class MailService implements IMailService {
  public async sendEmailVerificationOtp(email: string, otp: string): Promise<void> {
    const transporter = createMailTransporter();
    const subject = "Verify Your Email - Dhanya";
    const text =
      "Welcome to Dhanya!\n\n" +
      "Thank you for registering with our store.\n\n" +
      "Your email verification code is:\n\n" +
      otp +
      "\n\n" +
      "Use this code to verify your email address. This OTP is valid for 5 minutes.\n\n" +
      "If you did not create this account, you can ignore this email.\n\n" +
      "Regards,\n" +
      "Dhanya Team";

    if (!transporter) {
      console.warn(`[MAIL] SMTP not configured; verification OTP for ${email} not sent via SMTP.`);
      return;
    }

    await transporter.sendMail({
      from: config.smtpUser,
      to: email,
      subject,
      text,
    });
  }

  public async sendForgotPasswordOtp(email: string, otp: string): Promise<void> {
    const transporter = createMailTransporter();
    const subject = "Reset Your Password";
    const text =
      "You requested to reset your password.\n\n" +
      `Your OTP is: ${otp}` +
      "\n\nThis OTP is valid for 5 minutes." +
      "\n\nIf you didn't request this, please ignore this email.";

    if (!transporter) {
      console.warn(`[MAIL] SMTP not configured; password reset OTP for ${email} not sent via SMTP.`);
      return;
    }

    await transporter.sendMail({
      from: config.smtpUser,
      to: email,
      subject,
      text,
    });
  }
}
