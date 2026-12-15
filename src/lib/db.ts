import { PrismaClient } from "@prisma/client";
import { PrismaClient as PostgresPrismaClient } from "../../node_modules/.prisma/client-postgres";

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };
const databaseUrl = process.env.DATABASE_URL ?? "";
export const usesPostgres = /^postgres(?:ql)?:\/\//i.test(databaseUrl);
const createPrismaClient = () =>
  usesPostgres
    ? (new PostgresPrismaClient() as unknown as PrismaClient)
    : new PrismaClient();

export const db = globalForPrisma.prisma ?? createPrismaClient();
if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = db;
