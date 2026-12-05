
import type { Request, Response, NextFunction } from 'express';

import {
  getImageKitAuthParams,
  getImageKitPublicKey,
  getImageKitUrlEndpoint,
} from '../../lib/imagekit';

export function getImageKitAuthController(
  _req: Request,
  res: Response,
  next: NextFunction,
): void {
  try {
    const authParams = getImageKitAuthParams();

    res.status(200).json({
      ...authParams,
      publicKey: getImageKitPublicKey(),
      urlEndpoint: getImageKitUrlEndpoint(),
    });
  } catch (error) {
    next(error);
  }
}
