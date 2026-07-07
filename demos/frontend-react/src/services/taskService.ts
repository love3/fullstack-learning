// Service layer — selects a repository (real API or offline fallback) and
// exposes use-case methods to the UI. Detects backend availability once.
import { apiRepository, localRepository, API_BASE } from '../api/taskApi'
import type { TaskRepository } from '../api/taskApi'
import type { TaskCreate, TaskStatus, TaskUpdate } from '../types/task'

export type Mode = 'api' | 'offline'

let mode: Mode = 'api'
let repo: TaskRepository = apiRepository

/** Probe the backend once; fall back to localStorage if it's unreachable. */
export async function detectMode(): Promise<Mode> {
  try {
    const controller = new AbortController()
    const t = setTimeout(() => controller.abort(), 2500)
    const res = await fetch(`${API_BASE.replace(/\/api\/v1$/, '')}/health`, {
      signal: controller.signal,
    })
    clearTimeout(t)
    if (res.ok) {
      mode = 'api'
      repo = apiRepository
      return mode
    }
  } catch {
    /* fall through to offline */
  }
  mode = 'offline'
  repo = localRepository
  return mode
}

export const getMode = (): Mode => mode

export const taskService = {
  list: (status?: TaskStatus) => repo.list(status),
  create: (payload: TaskCreate) => repo.create(payload),
  update: (id: number, payload: TaskUpdate) => repo.update(id, payload),
  remove: (id: number) => repo.remove(id),
}
