import { UserDTO } from "../dto";
import { Role } from "../enums";
import { AuthenticationMapper } from "../mappers";
import {
  IAddressRepository,
  ICartRepository,
  IOrderRepository,
  ITransactionRunner,
  IUserRepository,
} from "../repositories/interfaces";

export interface DeleteUserResult {
  status: number;
  body: string;
}

export class AdminUserService {
  constructor(
    private readonly txRunner: ITransactionRunner,
    private readonly userRepository: IUserRepository,
    private readonly orderRepository: IOrderRepository,
    private readonly cartRepository: ICartRepository,
    private readonly addressRepository: IAddressRepository
  ) {}

  public async getAllUsers(): Promise<UserDTO[]> {
    const users = await this.userRepository.findAll();
    return users.map((u) => AuthenticationMapper.toUserDto(u));
  }

  public async updateUserRole(userId: number, role: Role): Promise<UserDTO> {
    const updated = await this.userRepository.updateRole(userId, role);
    if (!updated) {
      throw new Error("User not found");
    }
    return AuthenticationMapper.toUserDto(updated);
  }

  public async deleteUser(
    currentUserName: string | undefined,
    userId: number
  ): Promise<DeleteUserResult> {
    if (!currentUserName) {
      return { status: 401, body: "User not logged in" };
    }
    const currentUser = await this.userRepository.findByUserName(currentUserName);
    if (!currentUser) {
      return { status: 401, body: "User not logged in" };
    }
    if (currentUser.role !== Role.ADMIN) {
      return { status: 403, body: "Only admin can delete users" };
    }
    if (currentUser.id === userId) {
      return { status: 400, body: "You cannot delete your own admin account" };
    }

    await this.txRunner.withTransaction(async (tx) => {
      const targetUser = await this.userRepository.findById(userId, tx);
      if (!targetUser) {
        throw new Error("User not found");
      }

      // 1. Decouple orders (nullify user reference so orders are preserved)
      await this.orderRepository.decoupleUser(userId, tx);

      // 2. Delete Cart
      const cart = await this.cartRepository.findByUserId(userId, tx);
      if (cart) {
        await this.cartRepository.deleteById(cart.id, tx);
      }

      // 3. Delete Addresses
      await this.addressRepository.deleteByUserId(userId, tx);

      // 4. Delete target user
      await this.userRepository.deleteById(userId, tx);
    });

    return { status: 200, body: "User deleted successfully" };
  }
}
