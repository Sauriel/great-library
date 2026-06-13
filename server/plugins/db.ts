import { getDb, closeDb } from '~~/server/utils/db'

// Open the database on startup and close it cleanly on shutdown/hot-reload.
export default defineNitroPlugin((nitroApp) => {
  getDb().catch((err) => console.error('[db] Initialisierung fehlgeschlagen:', err))
  nitroApp.hooks.hook('close', async () => {
    await closeDb()
  })
})
