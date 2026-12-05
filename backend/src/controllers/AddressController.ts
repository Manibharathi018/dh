import { NextFunction, Request, Response } from "express";
import { AddressService } from "../services/AddressService";
import { parsePositiveIntParam } from "./requestHelpers";

export class AddressController {
  constructor(private readonly addressService: AddressService) {}

  public addAddress = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const result = await this.addressService.addAddress(req.user!.userName, req.body);
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  };

  public updateAddress = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const addressId = parsePositiveIntParam(req.params.addressId, "addressId");
      const result = await this.addressService.updateAddress(req.user!.userName, addressId, req.body);
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  };

  public deleteAddress = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const addressId = parsePositiveIntParam(req.params.addressId, "addressId");
      await this.addressService.deleteAddress(req.user!.userName, addressId);
      res.status(200).send();
    } catch (err) {
      next(err);
    }
  };

  public getAddressById = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const addressId = parsePositiveIntParam(req.params.addressId, "addressId");
      const result = await this.addressService.getAddressById(req.user!.userName, addressId);
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  };

  public getMyAddresses = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const result = await this.addressService.getMyAddresses(req.user!.userName);
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  };

  public setDefaultAddress = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const addressId = parsePositiveIntParam(req.params.addressId, "addressId");
      const result = await this.addressService.setDefaultAddress(req.user!.userName, addressId);
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  };
}
