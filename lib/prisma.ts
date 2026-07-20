import { PrismaClient } from '../app/generated/prisma/client'
import { PrismaPg } from '@prisma/adapter-pg'
import { Pool, type PoolConfig } from 'pg'
import { URL } from 'url'

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined
}

const connectionString = process.env.DATABASE_URL!
const dbUrl = new URL(connectionString)

const password = dbUrl.password ? decodeURIComponent(dbUrl.password) : undefined
const host = dbUrl.hostname && dbUrl.hostname.startsWith('%2F') 
  ? decodeURIComponent(dbUrl.hostname) 
  : dbUrl.hostname || undefined

const poolConfig: PoolConfig = {
  user: dbUrl.username || undefined,
  password,
  host,
  port: dbUrl.port ? parseInt(dbUrl.port, 10) : undefined,
  database: dbUrl.pathname.replace(/^\//, '') || undefined,
}

const pool = new Pool(poolConfig)
const adapter = new PrismaPg(pool)

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({ adapter })

if (process.env.NODE_ENV !== 'production') globalForPrisma.prisma = prisma
