import type { Request, Response, NextFunction } from "express";
import { randomBytes, timingSafeEqual } from "node:crypto";

import {
  AuthServiceError,
  loginUser,
  registerUser,
  refreshUser,
  logoutUser,
  logoutAllUserSessions,
} from "../services/auth.service";

const REFRESH_COOKIE = "arioshop_refresh";
const CSRF_COOKIE = "arioshop_csrf";
const COOKIE_PATH = "/api/auth";

const isProduction = process.env.NODE_ENV === "production";

const cookieBaseOptions = {
  path: COOKIE_PATH,
  secure: isProduction,
  sameSite: isProduction ? ("none" as const) : ("lax" as const),
};

function setSessionCookies(res: Response, refreshToken: string): string {
  const csrfToken = randomBytes(32).toString("hex");

  res.cookie(REFRESH_COOKIE, refreshToken, {
    ...cookieBaseOptions,
    httpOnly: true,
    maxAge: 30 * 24 * 60 * 60 * 1000,
  });

  res.cookie(CSRF_COOKIE, csrfToken, {
    ...cookieBaseOptions,
    httpOnly: false,
    maxAge: 30 * 24 * 60 * 60 * 1000,
  });

  return csrfToken;
}

function clearSessionCookies(res: Response): void {
  res.clearCookie(REFRESH_COOKIE, {
    ...cookieBaseOptions,
    httpOnly: true,
  });

  res.clearCookie(CSRF_COOKIE, {
    ...cookieBaseOptions,
    httpOnly: false,
  });
}

function readCookie(req: Request, name: string): string | undefined {
  const cookieHeader = req.headers.cookie;

  if (!cookieHeader) return undefined;

  const cookie = cookieHeader
    .split(";")
    .map((item) => item.trim())
    .find((item) => item.startsWith(`${name}=`));

  if (!cookie) return undefined;

  try {
    return decodeURIComponent(cookie.slice(name.length + 1));
  } catch {
    return undefined;
  }
}

function verifyCsrf(req: Request, res: Response): boolean {
  const cookieToken = readCookie(req, CSRF_COOKIE);
  const headerToken = req.headers["x-csrf-token"];

  if (
    !cookieToken ||
    typeof headerToken !== "string" ||
    cookieToken.length !== headerToken.length
  ) {
    res.status(403).json({ message: "CSRF validation failed" });
    return false;
  }

  const valid = timingSafeEqual(
    Buffer.from(cookieToken),
    Buffer.from(headerToken),
  );

  if (!valid) {
    res.status(403).json({ message: "CSRF validation failed" });
    return false;
  }

  return true;
}

function handleError(error: unknown, res: Response, next: NextFunction): void {
  if (error instanceof AuthServiceError) {
    res.status(error.statusCode).json({
      message: error.message,
    });
    return;
  }

  next(error);
}

export async function register(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const result = await registerUser(req.body);
    const { refreshToken, ...response } = result;

    const csrfToken = setSessionCookies(res, refreshToken);

    res.status(201).json({
      message: "Registration successful",
      ...response,
       csrfToken,
    });
  } catch (error: unknown) {
    handleError(error, res, next);
  }
}

export async function login(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const result = await loginUser(req.body);
    const { refreshToken, ...response } = result;

    const csrfToken = setSessionCookies(res, refreshToken);
    res.status(200).json({
      message: "Login successful",
      ...response,
       csrfToken,
    });
  } catch (error: unknown) {
    handleError(error, res, next);
  }
}

export async function refresh(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!verifyCsrf(req, res)) return;

    const rawToken = readCookie(req, REFRESH_COOKIE);

    if (!rawToken) {
      clearSessionCookies(res);
      res.status(401).json({ message: "Refresh token is required" });
      return;
    }

    const result = await refreshUser(rawToken);
    const { refreshToken, ...response } = result;

    const csrfToken = setSessionCookies(res, refreshToken);
    res.status(200).json({
      message: "Token refreshed successfully",
      ...response,
       csrfToken,
    });
  } catch (error: unknown) {
    if (error instanceof AuthServiceError && error.statusCode === 401) {
      clearSessionCookies(res);
    }

    handleError(error, res, next);
  }
}

export async function logout(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!verifyCsrf(req, res)) return;

    const rawToken = readCookie(req, REFRESH_COOKIE);

    if (rawToken) {
      await logoutUser(rawToken);
    }

    clearSessionCookies(res);

    res.status(200).json({
      message: "Logged out successfully",
    });
  } catch (error: unknown) {
    next(error);
  }
}

export async function logoutAll(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!verifyCsrf(req, res)) return;

    if (!req.user?.id) {
      res.status(401).json({ message: "Authentication required" });
      return;
    }

    await logoutAllUserSessions(req.user.id);

    clearSessionCookies(res);

    res.status(200).json({
      message: "All sessions have been logged out",
    });
  } catch (error: unknown) {
    next(error);
  }
}

export async function getCsrfToken(
  req: Request,
  res: Response,
): Promise<void> {
  const csrfToken = readCookie(req, CSRF_COOKIE);

  if (!csrfToken || !/^[a-f0-9]{64}$/i.test(csrfToken)) {
    res.status(401).json({
      message: "CSRF token is missing or invalid",
    });
    return;
  }

  res.status(200).json({
    csrfToken,
  });
}
