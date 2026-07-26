// Prisma config for MergeEcho
// See: https://pris.ly/d/config-datasource
//
// Local: DATABASE_URL → local Postgres
// Production (Neon): prefer DIRECT_URL (non-pooler) for migrate; fall back to DATABASE_URL
import "dotenv/config";
import { defineConfig } from "prisma/config";

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
  },
  datasource: {
    // Migrations work more reliably on Neon direct (non-pooler) connections.
    url: process.env.DIRECT_URL || process.env.DATABASE_URL,
  },
});
