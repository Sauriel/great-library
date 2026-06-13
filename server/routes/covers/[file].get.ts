import { createReadStream, existsSync } from 'node:fs'
import { join, basename } from 'node:path'
import { COVERS_DIR } from '~~/server/utils/db'

export default defineEventHandler((event) => {
  // basename() strips any path traversal attempt.
  const file = basename(getRouterParam(event, 'file') || '')
  const path = join(COVERS_DIR, file)

  if (!file || !existsSync(path)) {
    throw createError({ statusCode: 404, statusMessage: 'Cover nicht gefunden' })
  }

  setHeader(event, 'Content-Type', file.endsWith('.png') ? 'image/png' : 'image/jpeg')
  setHeader(event, 'Cache-Control', 'public, max-age=31536000, immutable')
  return sendStream(event, createReadStream(path))
})
