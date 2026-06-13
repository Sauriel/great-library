import { deleteJob } from '~~/server/utils/repo'

// Dismiss a job (e.g. a "not found" the user has handled manually).
export default defineEventHandler(async (event) => {
  await deleteJob(Number(getRouterParam(event, 'id')))
  return { ok: true }
})
