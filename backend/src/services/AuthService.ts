import crypto from "crypto";
import { DbClient } from "../config/database";
import { config } from "../config/env";
import {
  ForgotPasswordDTO,
  LoginRequestDTO,
  SignUpRequestDTO,
  UserDTO,
  VerifyEmailDTO,
} from "../dto";
import { Role } from "../enums";
import {
  BadCredentialsException,
  PasswordMismatchException,
  UserAlreadyRegistered,
  UsernameNotFound,
  VerificationException,
} from "../exceptions/AppError";
import { AuthenticationMapper } from "../mappers";
import { UserEntity } from "../models";
import {
  IAddressRepository,
  ICartItemsRepository,
  ICartRepository,
  ITransactionRunner,
  IUserRepository,
} from "../repositories/interfaces";
import { JwtUtils } from "../security/jwtUtils";
import { PasswordEncoder } from "../security/passwordEncoder";
import { IMailService } from "./MailService";

export class AuthService {
  constructor(
    private readonly txRunner: ITransactionRunner,
    private readonly userRepository: IUserRepository,
    private readonly addressRepository: IAddressRepository,
    private readonly cartRepository: ICartRepository,
    private readonly cartItemsRepository: ICartItemsRepository,
    private readonly passwordEncoder: PasswordEncoder,
    private readonly jwtUtils: JwtUtils,
    private readonly mailService: IMailService
  ) {}

  private generateOtp(): string {
    return String(100000 + crypto.randomInt(900000));
  }

  public async sendVerificationMail(email: string): Promise<void> {
    const otp = this.generateOtp();
    const expiry = new Date(Date.now() + 15 * 60 * 1000);
    const existing = await this.userRepository.findByUserName(email);

    if (!existing) {
      await this.userRepository.create({
        name: null,
        userName: email,
        password: null,
        role: Role.USER,
        isVerified: false,
        registrationCompleted: false,
        phoneNumber: null,
        emailVerificationOtp: otp,
        emailVerificationOtpExpiry: expiry,
        passwordResetOtp: null,
        passwordResetOtpExpiry: null,
      });
    } else {
      if (existing.registrationCompleted) {
        throw new UserAlreadyRegistered("user already registered");
      }
      if (existing.isVerified) {
        throw new VerificationException("Already verified");
      }
      existing.emailVerificationOtp = otp;
      existing.emailVerificationOtpExpiry = expiry;
      await this.userRepository.update(existing);
    }

    await this.mailService.sendEmailVerificationOtp(email, otp);
  }

  public async resendVerifyEmailOTP(email: string): Promise<void> {
    const user = await this.userRepository.findByUserName(email);
    if (!user) {
      throw new UsernameNotFound("User not found");
    }
    if (user.emailVerificationOtpExpiry && user.emailVerificationOtpExpiry.getTime() > Date.now()) {
      throw new VerificationException("wait for a while");
    }

    const otp = this.generateOtp();
    user.userName = email;
    user.emailVerificationOtp = otp;
    user.emailVerificationOtpExpiry = new Date(Date.now() + 15 * 60 * 1000);
    await this.userRepository.update(user);
    await this.mailService.sendEmailVerificationOtp(email, otp);
  }

  public async verifyEmailOTP(dto: VerifyEmailDTO): Promise<void> {
    const user = await this.userRepository.findByUserName(dto.userName);
    if (!user) {
      throw new UsernameNotFound("User not found");
    }
    if (user.isVerified) {
      throw new VerificationException("Email already verified");
    }
    if (
      !user.emailVerificationOtpExpiry ||
      user.emailVerificationOtpExpiry.getTime() < Date.now() ||
      dto.otp !== user.emailVerificationOtp
    ) {
      throw new VerificationException("Expired or Invalid otp");
    }

    user.isVerified = true;
    user.emailVerificationOtp = null;
    user.emailVerificationOtpExpiry = null;
    await this.userRepository.update(user);
  }

  public async registerUser(
    dto: SignUpRequestDTO,
    guestId: string | null
  ): Promise<{ user: UserDTO; token: string }> {
    const savedUser = await this.txRunner.withTransaction(async (tx) => {
      const user = await this.userRepository.findByUserName(dto.userName, tx);
      if (!user) {
        throw new UsernameNotFound("User not found. Please request verification first.");
      }
      if (!user.isVerified) {
        throw new VerificationException("Email is not verified.");
      }

      const encodedPassword = await this.passwordEncoder.encode(dto.password);
      const isAdmin =
        config.adminEmail.toLowerCase() === dto.userName.toLowerCase();

      const updated: UserEntity = {
        ...user,
        name: dto.name,
        userName: dto.userName,
        password: encodedPassword,
        phoneNumber: dto.phoneNumber ?? user.phoneNumber,
        isVerified: true,
        registrationCompleted: true,
        role: isAdmin ? Role.ADMIN : Role.USER,
        emailVerificationOtp: null,
        emailVerificationOtpExpiry: null,
      };
      await this.userRepository.update(updated, tx);

      if (dto.city && dto.city.trim() !== "") {
        await this.addressRepository.create(
          {
            userId: updated.id,
            city: dto.city ?? null,
            district: dto.district ?? null,
            state: dto.state ?? null,
            doorNumber: dto.doorNumber ?? null,
            pinCode: dto.pinCode ?? null,
            street: dto.street ?? null,
            defaultAddress: false,
          },
          tx
        );
      }

      await this.mergeGuestCart(updated.id, guestId, tx);
      return updated;
    });

    const token = this.jwtUtils.generateToken(savedUser.userName);
    return {
      user: AuthenticationMapper.toUserDto(savedUser, token),
      token,
    };
  }

  public async login(
    dto: LoginRequestDTO,
    guestId: string | null
  ): Promise<{ user: UserDTO; token: string }> {
    const user = await this.userRepository.findByUserNameOrPhoneNumber(dto.userNameOrPhoneNumber);
    if (!user) {
      throw new UsernameNotFound("User name not found");
    }
    if (!user.registrationCompleted) {
      throw new VerificationException("Complete your registration first.");
    }
    const validPassword = user.password
      ? await this.passwordEncoder.matches(dto.password, user.password)
      : false;
    if (!validPassword) {
      throw new BadCredentialsException("Invalid credentials");
    }

    await this.txRunner.withTransaction(async (tx) => {
      await this.mergeGuestCart(user.id, guestId, tx);
    });

    const token = this.jwtUtils.generateToken(user.userName);
    return {
      user: AuthenticationMapper.toUserDto(user, token),
      token,
    };
  }

  public async forgotPasswordEmail(email: string): Promise<void> {
    const user = await this.userRepository.findByUserName(email);
    if (!user) {
      throw new UsernameNotFound("Username not found exception");
    }
    const otp = this.generateOtp();
    user.passwordResetOtp = otp;
    user.passwordResetOtpExpiry = new Date(Date.now() + 5 * 60 * 1000);
    await this.userRepository.update(user);
    await this.mailService.sendForgotPasswordOtp(email, otp);
  }

  public async resetPassword(dto: ForgotPasswordDTO): Promise<void> {
    const user = await this.userRepository.findByPasswordResetOtp(dto.otp);
    if (
      !user ||
      !user.passwordResetOtpExpiry ||
      user.passwordResetOtpExpiry.getTime() < Date.now()
    ) {
      throw new UsernameNotFound("Invalid otp or expired");
    }
    if (dto.newPassword !== dto.confirmPassword) {
      throw new PasswordMismatchException("password mismatch");
    }

    user.password = await this.passwordEncoder.encode(dto.confirmPassword);
    user.passwordResetOtp = null;
    user.passwordResetOtpExpiry = null;
    await this.userRepository.update(user);
  }

  public async getCurrentUser(userName: string | undefined): Promise<UserDTO> {
    if (!userName) {
      throw new UsernameNotFound("no user logged in");
    }
    const user = await this.userRepository.findByUserName(userName);
    if (!user) {
      throw new UsernameNotFound("User not found");
    }
    return AuthenticationMapper.toUserDto(user);
  }

  private async mergeGuestCart(userId: number, guestId: string | null, tx: DbClient): Promise<void> {
    if (!guestId) return;

    const guestCart = await this.cartRepository.findByGuestId(guestId, tx);
    if (!guestCart) return;

    const userCart = await this.cartRepository.findByUserId(userId, tx);
    if (!userCart) {
      await this.cartRepository.assignToUser(guestCart.id, userId, tx);
      return;
    }

    const userItems = userCart.items ?? [];
    const guestItems = guestCart.items ?? [];

    for (const guestItem of guestItems) {
      const existingItem = userItems.find(
        (u) => u.productId === guestItem.productId && (u.size ?? null) === (guestItem.size ?? null)
      );
      if (existingItem) {
        existingItem.quantity += guestItem.quantity;
        existingItem.price += guestItem.price;
        await this.cartItemsRepository.update(existingItem.id, existingItem.quantity, existingItem.price, undefined, tx);
      } else {
        await this.cartItemsRepository.update(
          guestItem.id,
          guestItem.quantity,
          guestItem.price,
          userCart.id,
          tx
        );
        userItems.push({ ...guestItem, cartId: userCart.id });
      }
    }

    let totalAmount = 0;
    let numberOfProducts = 0;
    for (const item of userItems) {
      totalAmount += item.price;
      numberOfProducts += item.quantity;
    }

    await this.cartRepository.updateTotals(userCart.id, numberOfProducts, totalAmount, tx);
    await this.cartRepository.deleteById(guestCart.id, tx);
  }
}
