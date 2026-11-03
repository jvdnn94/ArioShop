import type { Request, Response, NextFunction } from "express";
import { Prisma } from "../generated/prisma/client";
import {
  getUserAddresses,
  createUserAddress,
  updateUserAddress,
  deleteUserAddress,
} from "../services/address.service";
import type {
  CreateAddressInput,
  UpdateAddressInput,
} from "../validators/address.validator";

export async function getAddresses(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const userId = req.user?.id;

    if (!userId) {
      res.status(401).json({
        message: "Authentication required",
      });
      return;
    }

    const addresses = await getUserAddresses(userId);

    res.status(200).json({
      message: "Addresses retrieved successfully",
      addresses,
    });
  } catch (error: unknown) {
    next(error);
  }
}

export async function createAddress(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const userId = req.user?.id;

    if (!userId) {
      res.status(401).json({
        message: "Authentication required",
      });
      return;
    }

    const data = req.body as CreateAddressInput;
    const address = await createUserAddress(userId, data);

    res.status(201).json({
      message: "Address created successfully",
      address,
    });
  } catch (error: unknown) {
    next(error);
  }
}

export async function updateAddress(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const userId = req.user?.id;

    if (!userId) {
      res.status(401).json({
        message: "Authentication required",
      });
      return;
    }

    const addressId = Array.isArray(req.params.id)
      ? req.params.id[0]
      : req.params.id;

    if (!addressId) {
      res.status(400).json({
        message: "Address ID is required",
      });
      return;
    }

    if (!addressId) {
      res.status(400).json({
        message: "Address ID is required",
      });
      return;
    }

    const data = req.body as UpdateAddressInput;
    const address = await updateUserAddress(userId, addressId, data);

    if (!address) {
      res.status(404).json({
        message: "Address not found",
      });
      return;
    }

    res.status(200).json({
      message: "Address updated successfully",
      address,
    });
  } catch (error: unknown) {
    next(error);
  }
}

export async function deleteAddress(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const userId = req.user?.id;

    if (!userId) {
      res.status(401).json({
        message: "Authentication required",
      });
      return;
    }

    const addressId = Array.isArray(req.params.id)
      ? req.params.id[0]
      : req.params.id;

    if (!addressId) {
      res.status(400).json({
        message: "Address ID is required",
      });
      return;
    }

    if (!addressId) {
      res.status(400).json({
        message: "Address ID is required",
      });
      return;
    }

    const address = await deleteUserAddress(userId, addressId);

    if (!address) {
      res.status(404).json({
        message: "Address not found",
      });
      return;
    }

    res.status(200).json({
      message: "Address deleted successfully",
      address,
    });
  } catch (error: unknown) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2025"
    ) {
      res.status(404).json({
        message: "Address not found",
      });
      return;
    }

    next(error);
  }
}
