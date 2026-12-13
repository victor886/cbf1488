import { config } from '../config.js'
import { PostgresRepository } from './postgres-repository.js'
import { CloudBaseRepository } from './cloudbase-repository.js'

export async function createRepository() {
  const repository = config.storageDriver === 'postgres'
    ? new PostgresRepository(config.databaseUrl, config.databasePoolMax)
    : config.storageDriver === 'cloudbase'
      ? new CloudBaseRepository(config.cloudbaseEnvId, config.cloudbaseApiKey)
      : null
  if (!repository) throw new Error('请选择 CloudBase 存储；不启用本地业务数据库。')
  return repository.init()
}
