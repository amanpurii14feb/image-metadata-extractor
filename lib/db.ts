import { Prisma, PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

function neonFriendlyDatabaseUrl() {
  const raw = process.env.DATABASE_URL;
  if (!raw) return undefined;
  try {
    const url = new URL(raw);
    if (url.hostname.includes("neon.tech")) {
      url.searchParams.set("pgbouncer", "true");
      url.searchParams.set("connection_limit", "1");
      url.searchParams.set("pool_timeout", "30");
      url.searchParams.set("connect_timeout", "20");
    }
    return url.toString();
  } catch {
    return raw;
  }
}

export const db =
  globalForPrisma.prisma ??
  new PrismaClient({
    datasourceUrl: neonFriendlyDatabaseUrl(),
    log: process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"],
  });

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = db;

function isTransientDatabaseError(error: unknown) {
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    return ["P1001", "P1002", "P1017", "P2024"].includes(error.code);
  }
  const message = error instanceof Error ? error.message : String(error);
  return /can't reach database|connection.*closed|server has closed|timed out|connection pool/i.test(message);
}

export async function withDbRetry<T>(operation: () => Promise<T>, attempts = 4): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt < attempts; attempt += 1) {
    try {
      return await operation();
    } catch (error) {
      lastError = error;
      if (!isTransientDatabaseError(error) || attempt === attempts - 1) throw error;
      await new Promise((resolve) => setTimeout(resolve, 500 * 2 ** attempt));
    }
  }
  throw lastError;
}

export async function getDemoUser() {
  const email = "demo@metascope.local";
  const existing = await withDbRetry(() => db.user.findUnique({ where: { email } }));
  if (existing) return existing;
  try {
    return await withDbRetry(() => db.user.create({
      data: {
      name: "Coding Developer",
      email,
      passwordHash: "AUTH_NOT_ENABLED",
      settings: { create: {} },
      },
    }));
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      const racedUser = await withDbRetry(() => db.user.findUnique({ where: { email } }));
      if (racedUser) return racedUser;
    }
    throw error;
  }
}

export async function ensureAdminUser(passwordHash: string) {
  return withDbRetry(() => db.user.upsert({
    where: { email: "admin@aman" },
    update: { name: "Admin", role: "ADMIN", passwordHash },
    create: { name: "Admin", email: "admin@aman", role: "ADMIN", passwordHash, settings: { create: {} } },
  }));
}
