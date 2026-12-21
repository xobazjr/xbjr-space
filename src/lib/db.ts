import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient; prismaSchemaVersion?: string };
const prismaSchemaVersion = "20261221210000_direct_messages";
export const db = globalForPrisma.prisma && globalForPrisma.prismaSchemaVersion === prismaSchemaVersion
  ? globalForPrisma.prisma
  : new PrismaClient();
if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = db;
  globalForPrisma.prismaSchemaVersion = prismaSchemaVersion;
}
