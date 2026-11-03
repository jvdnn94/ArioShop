
import type { Request, Response, NextFunction } from 'express';
import {
  AuthServiceError,
  loginUser,
  registerUser,
} from '../services/auth.service';

export async function register(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
     const result = await registerUser(req.body);

    res.status(201).json({
      message: 'Registration successful',
      ...result,
    });
  } catch (error: unknown) {
    if (error instanceof AuthServiceError) {
      res.status(error.statusCode).json({
        message: error.message,
      });
      return;
    }

    next(error);
  }
}


export async function login(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const result = await loginUser(req.body);

    res.status(200).json({
      message: 'Login successful',
      ...result,
    });
  } catch (error: unknown) {
    if (error instanceof AuthServiceError) {
      res.status(error.statusCode).json({
        message: error.message,
      });
      return;
    }

    next(error);
  }
}

