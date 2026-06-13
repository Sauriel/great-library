import { lookupByEan, LOOKUP_TYPES } from './bookLookup'
import { isDuplicateError } from './db'
import {
  claimNextJob,
  deleteJob,
  markJob,
  getBookByIsbn,
  createBook,
  type ScanJob,
} from './repo'

let running = false

/**
 * Start draining the scan queue if a worker isn't already running. Cheap to
 * call on every enqueue — concurrent calls are coalesced into one loop.
 */
export function kickWorker() {
  if (running) return
  running = true
  void drain()
}

async function drain() {
  try {
    for (;;) {
      const job = await claimNextJob()
      if (!job) break
      await processJob(job)
    }
  } catch (err) {
    console.error('[queue] Worker-Fehler:', err)
  } finally {
    running = false
  }
}

async function processJob(job: ScanJob) {
  try {
    if (!LOOKUP_TYPES.has(job.type)) {
      // Non-product scan: store the raw content as a title, no online lookup.
      await createBook({ media_type: 'other', title: job.content })
      await deleteJob(job.id)
      return
    }

    // Already in the collection (e.g. added manually meanwhile) — nothing to do.
    if (await getBookByIsbn(job.code)) {
      await deleteJob(job.id)
      return
    }

    let meta
    try {
      meta = await lookupByEan(job.content)
    } catch {
      await markJob(job.id, 'not_found', 'Online nichts gefunden')
      return
    }

    try {
      await createBook(meta)
    } catch (err) {
      if (!isDuplicateError(err)) throw err
      // Raced with another insert of the same ISBN — the book exists, all good.
    }
    await deleteJob(job.id)
  } catch (err: any) {
    await markJob(job.id, 'error', String(err?.message || err)).catch(() => {})
  }
}
