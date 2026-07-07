// API client layer — the ONLY place that knows how to talk HTTP to the backend.
// It exposes a repository-style interface so the service layer is transport-agnostic.
import type { Task, TaskCreate, TaskUpdate, TaskStatus } from '../types/task'

const API_BASE =
  (import.meta.env.VITE_API_BASE as string | undefined) ??
  'http://localhost:8000/api/v1'

export interface TaskRepository {
  list(status?: TaskStatus): Promise<Task[]>
  create(payload: TaskCreate): Promise<Task>
  update(id: number, payload: TaskUpdate): Promise<Task>
  remove(id: number): Promise<void>
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: { 'Content-Type': 'application/json' },
    ...init,
  })
  if (!res.ok) {
    const detail = await res.text()
    throw new Error(`API ${res.status}: ${detail}`)
  }
  return (res.status === 204 ? undefined : await res.json()) as T
}

// --- Real backend implementation -------------------------------------------
export const apiRepository: TaskRepository = {
  list: (status) =>
    request<Task[]>(`/tasks${status ? `?status=${status}` : ''}`),
  create: (payload) =>
    request<Task>('/tasks', { method: 'POST', body: JSON.stringify(payload) }),
  update: (id, payload) =>
    request<Task>(`/tasks/${id}`, { method: 'PATCH', body: JSON.stringify(payload) }),
  remove: (id) => request<void>(`/tasks/${id}`, { method: 'DELETE' }),
}

// --- Offline fallback (used on GitHub Pages where no backend is running) -----
// Mirrors the backend behaviour using localStorage so the hosted demo works.
const LS_KEY = 'fsl.tasks'

function load(): Task[] {
  try {
    return JSON.parse(localStorage.getItem(LS_KEY) ?? '[]') as Task[]
  } catch {
    return []
  }
}
function save(tasks: Task[]) {
  localStorage.setItem(LS_KEY, JSON.stringify(tasks))
}

export const localRepository: TaskRepository = {
  async list(status) {
    const tasks = load().sort((a, b) => b.created_at.localeCompare(a.created_at))
    return status ? tasks.filter((t) => t.status === status) : tasks
  },
  async create(payload) {
    const tasks = load()
    const now = new Date().toISOString()
    const task: Task = {
      id: tasks.reduce((m, t) => Math.max(m, t.id), 0) + 1,
      title: payload.title,
      description: payload.description ?? '',
      status: payload.status ?? 'todo',
      created_at: now,
      updated_at: now,
    }
    save([task, ...tasks])
    return task
  },
  async update(id, payload) {
    const tasks = load()
    const task = tasks.find((t) => t.id === id)
    if (!task) throw new Error(`Task ${id} not found`)
    Object.assign(task, payload, { updated_at: new Date().toISOString() })
    save(tasks)
    return task
  },
  async remove(id) {
    save(load().filter((t) => t.id !== id))
  },
}

export { API_BASE }
