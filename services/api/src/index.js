import './load-env.js'
import { config } from './config.js'
import pg from 'pg'

const profile = process.env.API_PROFILE || 'full'
let app
let repository

if (profile === 'matches-readonly' || profile === 'public-readonly') {
  if (!process.env.DATABASE_URL) throw new Error('The read-only API profile requires DATABASE_URL.')
  const { Pool } = pg
  repository = new Pool({
    connectionString: process.env.DATABASE_URL,
    max: Number(process.env.DATABASE_POOL_MAX || 3),
    idleTimeoutMillis: 10_000,
    connectionTimeoutMillis: 5_000,
    keepAlive: true
  })
  const { createMatchesReadOnlyApp } = await import('./matches-readonly-app.js')
  app = createMatchesReadOnlyApp(repository)
} else {
  const { createApp } = await import('./app.js')
  const { createRepository } = await import('./storage/create-repository.js')
  if (config.env === 'production') {
    if (!['postgres', 'cloudbase'].includes(config.storageDriver)) throw new Error('Production API must use PostgreSQL storage.')
    if (config.storageDriver === 'postgres' && !config.databaseUrl) throw new Error('Production API requires DATABASE_URL.')
    if (config.storageDriver === 'cloudbase' && (!config.cloudbaseEnvId || !config.cloudbaseApiKey)) {
      throw new Error('Production API requires CLOUDBASE_ENV_ID and CLOUDBASE_API_KEY when STORAGE_DRIVER=cloudbase.')
    }
    if (!process.env.TOKEN_SECRET || process.env.TOKEN_SECRET.length < 32) throw new Error('Production API requires a TOKEN_SECRET of at least 32 characters.')
  }
  repository = await createRepository()
  app = createApp(repository)
}

const host = process.env.HOST || '0.0.0.0'
const server = app.listen(config.port, host, () => {
  console.log(`CBF1488 API listening on http://127.0.0.1:${config.port}`)
  console.log(`Storage driver: ${profile === 'matches-readonly' || profile === 'public-readonly' ? 'postgres relational' : config.storageDriver}`)
})

async function shutdown(signal) {
  console.log(`Received ${signal}, shutting down`)
  server.close(async () => {
    if (typeof repository?.close === 'function') await repository.close()
    else if (typeof repository?.end === 'function') await repository.end()
    process.exit(0)
  })
}

process.on('SIGINT', () => shutdown('SIGINT'))
process.on('SIGTERM', () => shutdown('SIGTERM'))
