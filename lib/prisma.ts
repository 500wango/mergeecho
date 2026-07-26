import { PrismaClient } from '../app/generated/prisma/client'
import { PrismaPg } from '@prisma/adapter-pg'
import { Pool, type PoolConfig } from 'pg'
import { URL } from 'url'

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined
}

/**
 * Build a pg Pool that works for:
 * - Local dev: TCP (localhost:5432) or Unix socket (?host=/var/run/postgresql)
 * - Production: Neon (requires TLS with full certificate verification)
 */
function createPool(connectionString: string): Pool {
  const dbUrl = new URL(connectionString)

  // libpq-style Unix socket: ?host=/var/run/postgresql
  const hostParam = dbUrl.searchParams.get('host')
  const decodedHostname = dbUrl.hostname.startsWith('%2F')
    ? decodeURIComponent(dbUrl.hostname)
    : dbUrl.hostname
  const unixSocket =
    hostParam?.startsWith('/') ? hostParam : decodedHostname.startsWith('/') ? decodedHostname : null

  if (unixSocket) {
    const poolConfig: PoolConfig = {
      user: dbUrl.username || undefined,
      password: dbUrl.password ? decodeURIComponent(dbUrl.password) : undefined,
      host: unixSocket,
      database: dbUrl.pathname.replace(/^\//, '') || undefined,
    }
    return new Pool(poolConfig)
  }

  // TCP: local Postgres or Neon. Preserve standard connection-string options,
  // but strip Prisma-only `schema` because pg does not use it.
  const urlForPg = new URL(connectionString)
  urlForPg.searchParams.delete('schema')
  const isNeon = decodedHostname.endsWith('.neon.tech')
  const sslMode = urlForPg.searchParams.get('sslmode')
  const wantsVerifiedSsl =
    isNeon || sslMode === 'require' || sslMode === 'verify-full' || sslMode === 'verify-ca'

  const poolConfig: PoolConfig = {
    connectionString: urlForPg.toString(),
  }

  if (wantsVerifiedSsl) {
    // pg gives connection-string SSL options precedence over PoolConfig.ssl.
    // Remove sslmode first so this verified TLS configuration cannot be overwritten.
    urlForPg.searchParams.delete('sslmode')
    poolConfig.connectionString = urlForPg.toString()
    poolConfig.ssl = { rejectUnauthorized: true }
  }

  return new Pool(poolConfig)
}

const connectionString = process.env.DATABASE_URL
if (!connectionString) {
  throw new Error('DATABASE_URL is not set')
}

const pool = createPool(connectionString)
const adapter = new PrismaPg(pool)

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({ adapter })

if (process.env.NODE_ENV !== 'production') globalForPrisma.prisma = prisma
