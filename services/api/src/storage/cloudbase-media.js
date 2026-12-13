import crypto from 'node:crypto'
import { config } from '../config.js'
import { ApiError } from '../errors.js'
const BUCKET = 'cbf1488-media'
const extensions = {'image/jpeg':'.jpg','image/png':'.png','image/webp':'.webp','image/gif':'.gif','video/mp4':'.mp4','video/quicktime':'.mov'}
export async function uploadMedia(file, prefix = 'media') {
  if (!file) throw new ApiError(400, 'MISSING_FILE', '请选择要上传的文件')
  if (!extensions[file.mimetype]) throw new ApiError(400, 'UNSUPPORTED_FILE', '不支持该文件格式')
  if (!config.cloudbaseEnvId || !config.cloudbaseApiKey) throw new ApiError(503, 'STORAGE_NOT_CONFIGURED', '云存储暂不可用')
  const key = `${prefix}/${crypto.randomUUID()}${extensions[file.mimetype]}`
  const base = `https://${config.cloudbaseEnvId}.api.tcloudbasegateway.com`
  const url = `${base}/v1/storages/object/${BUCKET}/${key}`
  const response = await fetch(url, {method:'POST',headers:{authorization:`Bearer ${config.cloudbaseApiKey}`,'content-type':file.mimetype,'x-upsert':'false'},body:file.buffer,signal:AbortSignal.timeout(30000)})
  if (!response.ok) throw new ApiError(503, 'CLOUD_UPLOAD_FAILED', '上传失败，请稍后重试')
  return {url,bucket:BUCKET,key,type:file.mimetype.startsWith('video/')?'video':'image',size:file.size}
}

export async function deleteMedia(url) {
  const base = `https://${config.cloudbaseEnvId}.api.tcloudbasegateway.com/v1/storages/object/${BUCKET}/`
  if (!url.startsWith(base)) throw new ApiError(403, 'FORBIDDEN', '无效媒体地址')
  const response = await fetch(url, {method:'DELETE',headers:{authorization:`Bearer ${config.cloudbaseApiKey}`},signal:AbortSignal.timeout(30000)})
  if (!response.ok && response.status !== 404) throw new ApiError(503, 'CLOUD_DELETE_FAILED', '媒体清理失败，请稍后重试')
}
