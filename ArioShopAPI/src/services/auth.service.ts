
import bcrypt from "bcrypt";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { Prisma } from "../generated/prisma/client";
import { prisma } from "../lib/prisma";
import { generateAccessToken } from "../utils/jwt";
import type { LoginInput, RegisterInput } from "../validators/auth.validator";

const REFRESH_TOKEN_TTL_DAYS = 30;
const REFRESH_TOKEN_FAMILY_TTL_DAYS = 90;

export class AuthServiceError extends Error {
  constructor(
    message: string,
    public readonly statusCode: number,
  ) {
    super(message);
    this.name = "AuthServiceError";
  }
}

function hashRefreshToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

function createRawRefreshToken(): string {
  return randomBytes(32).toString("base64url");
}

function getExpiryDates(familyExpiresAt: Date) {
  const now = new Date();
  const tokenExpiry = new Date(
    now.getTime() + REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000,
  );

  return {
    now,
    expiresAt:
      tokenExpiry < familyExpiresAt ? tokenExpiry : familyExpiresAt,
  };
}

async function createRefreshSession(
  tx: Prisma.TransactionClient,
  userId: string,
) {
  const rawToken = createRawRefreshToken();
  const familyId = randomUUID();
  const familyExpiresAt = new Date(
    Date.now() +
      REFRESH_TOKEN_FAMILY_TTL_DAYS * 24 * 60 * 60 * 1000,
  );

  const { expiresAt } = getExpiryDates(familyExpiresAt);

  await tx.refreshToken.create({
    data: {
      userId,
      familyId,
      tokenHash: hashRefreshToken(rawToken),
      expiresAt,
      familyExpiresAt,
    },
  });

  return rawToken;
}

export async function registerUser(input: RegisterInput) {
  const existingUser = await prisma.user.findFirst({
    where: {
      OR: [{ email: input.email }, { phone: input.phone }],
    },
    select: {
      email: true,
      phone: true,
    },
  });

  if (existingUser) {
    if (existingUser.email === input.email) {
      throw new AuthServiceError("Email is already registered", 409);
    }

    throw new AuthServiceError("Phone number is already registered", 409);
  }

  const passwordHash = await bcrypt.hash(input.password, 12);

  try {
    const result = await prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          firstName: input.firstName,
          lastName: input.lastName,
          phone: input.phone,
          email: input.email,
          passwordHash,
        },
        select: {
          id: true,
          firstName: true,
          lastName: true,
          phone: true,
          email: true,
          role: true,
          createdAt: true,
        },
      });

      const refreshToken = await createRefreshSession(tx, user.id);

      return { user, refreshToken };
    });

    return {
      accessToken: generateAccessToken(result.user.id),
      refreshToken: result.refreshToken,
      user: result.user,
    };
  } catch (error: unknown) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      throw new AuthServiceError(
        "Email or phone number is already registered",
        409,
      );
    }

    throw error;
  }
}

export async function loginUser(input: LoginInput) {
  const user = await prisma.user.findUnique({
    where: {
      email: input.email,
    },
    select: {
      id: true,
      firstName: true,
      lastName: true,
      phone: true,
      email: true,
      passwordHash: true,
      role: true,
      isActive: true,
    },
  });

  if (!user) {
    throw new AuthServiceError("Invalid email or password", 401);
  }

  const isPasswordValid = await bcrypt.compare(
    input.password,
    user.passwordHash,
  );

  if (!isPasswordValid) {
    throw new AuthServiceError("Invalid email or password", 401);
  }

  if (!user.isActive) {
    throw new AuthServiceError("Account is inactive", 403);
  }

  const refreshToken = await prisma.$transaction((tx) =>
    createRefreshSession(tx, user.id),
  );

  return {
    accessToken: generateAccessToken(user.id),
    refreshToken,
    user: {
      id: user.id,
      firstName: user.firstName,
      lastName: user.lastName,
      phone: user.phone,
      email: user.email,
      role: user.role,
    },
  };
}

type RefreshOutcome =
  | { status: "success"; refreshToken: string; userId: string }
  | { status: "invalid" }
  | { status: "reused" }
  | { status: "inactive" };

export async function refreshUser(rawToken: string) {
  if (!rawToken) {
    throw new AuthServiceError("Refresh token is required", 401);
  }

  const tokenHash = hashRefreshToken(rawToken);

  const outcome = await prisma.$transaction(
    async (tx): Promise<RefreshOutcome> => {
      const currentToken = await tx.refreshToken.findUnique({
        where: { tokenHash },
        include: {
          user: {
            select: {
              id: true,
              isActive: true,
            },
          },
        },
      });

      if (!currentToken) {
        return { status: "invalid" };
      }

      if (currentToken.usedAt) {
        await tx.refreshToken.updateMany({
          where: {
            userId: currentToken.userId,
            familyId: currentToken.familyId,
            revokedAt: null,
          },
          data: { revokedAt: new Date() },
        });

        return { status: "reused" };
      }

      if (
        currentToken.revokedAt ||
        currentToken.expiresAt <= new Date() ||
        currentToken.familyExpiresAt <= new Date()
      ) {
        return { status: "invalid" };
      }

      if (!currentToken.user.isActive) {
        await tx.refreshToken.updateMany({
          where: {
            userId: currentToken.userId,
            familyId: currentToken.familyId,
            revokedAt: null,
          },
          data: { revokedAt: new Date() },
        });

        return { status: "inactive" };
      }

      const now = new Date();

      const consumed = await tx.refreshToken.updateMany({
        where: {
          id: currentToken.id,
          usedAt: null,
          revokedAt: null,
          expiresAt: { gt: now },
          familyExpiresAt: { gt: now },
        },
        data: { usedAt: now },
      });

      if (consumed.count !== 1) {
        const latestToken = await tx.refreshToken.findUnique({
          where: { id: currentToken.id },
          select: { usedAt: true },
        });

        if (latestToken?.usedAt) {
          await tx.refreshToken.updateMany({
            where: {
              userId: currentToken.userId,
              familyId: currentToken.familyId,
              revokedAt: null,
            },
            data: { revokedAt: new Date() },
          });

          return { status: "reused" };
        }

        return { status: "invalid" };
      }

      const newRawToken = createRawRefreshToken();
      const { expiresAt } = getExpiryDates(
        currentToken.familyExpiresAt,
      );

      const replacement = await tx.refreshToken.create({
        data: {
          userId: currentToken.userId,
          familyId: currentToken.familyId,
          tokenHash: hashRefreshToken(newRawToken),
          expiresAt,
          familyExpiresAt: currentToken.familyExpiresAt,
        },
      });

      await tx.refreshToken.update({
        where: { id: currentToken.id },
        data: { replacedByTokenId: replacement.id },
      });

      return {
        status: "success",
        refreshToken: newRawToken,
        userId: currentToken.userId,
      };
    },
  );

  if (outcome.status === "reused") {
    throw new AuthServiceError(
      "Refresh token reuse detected. Session family revoked.",
      401,
    );
  }

  if (outcome.status === "inactive") {
    throw new AuthServiceError("Account is inactive", 403);
  }

  if (outcome.status === "invalid") {
    throw new AuthServiceError("Invalid or expired refresh token", 401);
  }

  return {
    accessToken: generateAccessToken(outcome.userId),
    refreshToken: outcome.refreshToken,
  };
}

export async function logoutUser(rawToken: string) {
  if (!rawToken) return;

  await prisma.refreshToken.updateMany({
    where: {
      tokenHash: hashRefreshToken(rawToken),
      revokedAt: null,
    },
    data: {
      revokedAt: new Date(),
    },
  });
}

export async function logoutAllUserSessions(userId: string) {
  await prisma.refreshToken.updateMany({
    where: {
      userId,
      revokedAt: null,
    },
    data: {
      revokedAt: new Date(),
    },
  });
}
