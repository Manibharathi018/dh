import { AddressRequestDTO, AddressResponseDTO } from "../dto";
import { Role } from "../enums";
import { AddressException, UsernameNotFound } from "../exceptions/AppError";
import { AddressMapper } from "../mappers";
import {
  IAddressRepository,
  ITransactionRunner,
  IUserRepository,
} from "../repositories/interfaces";

export class AddressService {
  constructor(
    private readonly txRunner: ITransactionRunner,
    private readonly userRepository: IUserRepository,
    private readonly addressRepository: IAddressRepository
  ) {}

  private async requireUser(userName: string) {
    const user = await this.userRepository.findByUserName(userName);
    if (!user) {
      throw new UsernameNotFound("User name not found");
    }
    return user;
  }

  public async addAddress(userName: string, dto: AddressRequestDTO): Promise<AddressResponseDTO> {
    const user = await this.requireUser(userName);
    const saved = await this.addressRepository.create({
      userId: user.id,
      doorNumber: dto.doorNumber ?? null,
      street: dto.street ?? null,
      city: dto.city ?? null,
      district: dto.district ?? null,
      state: dto.state ?? null,
      pinCode: dto.pinCode ?? null,
      defaultAddress: Boolean(dto.defaultAddress),
    });
    return AddressMapper.toAddressDTO(saved);
  }

  public async updateAddress(
    userName: string,
    addressId: number,
    dto: AddressRequestDTO
  ): Promise<AddressResponseDTO> {
    const user = await this.requireUser(userName);
    const address = await this.addressRepository.findById(addressId);
    if (!address) {
      throw new AddressException("Address not found");
    }
    if (address.userId !== user.id) {
      throw new AddressException("You are not authorized to update this address");
    }

    const updated = await this.addressRepository.update({
      ...address,
      doorNumber: dto.doorNumber ?? null,
      street: dto.street ?? null,
      city: dto.city ?? null,
      district: dto.district ?? null,
      state: dto.state ?? null,
      pinCode: dto.pinCode ?? null,
      defaultAddress: dto.defaultAddress ?? address.defaultAddress,
    });
    return AddressMapper.toAddressDTO(updated);
  }

  public async deleteAddress(userName: string, addressId: number): Promise<void> {
    const user = await this.requireUser(userName);
    const address = await this.addressRepository.findById(addressId);
    if (!address) {
      throw new AddressException("Address not found");
    }
    if (address.userId !== user.id) {
      throw new AddressException("You are not authorized to delete this address");
    }
    await this.addressRepository.deleteById(addressId);
  }

  public async getAddressById(userName: string, addressId: number): Promise<AddressResponseDTO> {
    const user = await this.requireUser(userName);
    const address = await this.addressRepository.findById(addressId);
    if (!address) {
      throw new AddressException("Address not found");
    }
    if (address.userId !== user.id && user.role !== Role.ADMIN) {
      throw new AddressException("You are not authorized to view this address");
    }
    return AddressMapper.toAddressDTO(address);
  }

  public async getMyAddresses(userName: string): Promise<AddressResponseDTO[]> {
    const user = await this.requireUser(userName);
    const list = await this.addressRepository.findByUserId(user.id);
    return list.map(AddressMapper.toAddressDTO);
  }

  public async setDefaultAddress(userName: string, addressId: number): Promise<AddressResponseDTO> {
    const user = await this.requireUser(userName);
    const updated = await this.txRunner.withTransaction(async (tx) => {
      const address = await this.addressRepository.findById(addressId, tx);
      if (!address) {
        throw new AddressException("Address not found");
      }
      if (address.userId !== user.id) {
        throw new AddressException("You are not authorized to modify this address");
      }
      const old = await this.addressRepository.findDefaultByUserId(user.id, tx);
      if (old && old.id !== address.id) {
        await this.addressRepository.update({ ...old, defaultAddress: false }, tx);
      }
      return this.addressRepository.update({ ...address, defaultAddress: true }, tx);
    });
    return AddressMapper.toAddressDTO(updated);
  }
}
