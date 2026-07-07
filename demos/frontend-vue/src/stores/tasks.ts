// State-management layer — a Pinia store encapsulating task state + actions.
// Components consume this store and never call the service/API directly.
import { defineStore } from 'pinia'
import { detectMode, getMode, taskService, type Mode } from '../services/taskService'
import type { Task, TaskCreate, TaskStatus, TaskUpdate } from '../types/task'

interface State {
  tasks: Task[]
  filter: TaskStatus | 'all'
  loading: boolean
  error: string | null
  mode: Mode
}

export const useTaskStore = defineStore('tasks', {
  state: (): State => ({
    tasks: [],
    filter: 'all',
    loading: true,
    error: null,
    mode: 'api',
  }),
  actions: {
    async init() {
      this.mode = await detectMode()
      await this.refresh()
    },
    async refresh() {
      this.loading = true
      this.error = null
      try {
        this.tasks = await taskService.list(
          this.filter === 'all' ? undefined : this.filter,
        )
      } catch (e) {
        this.error = (e as Error).message
      } finally {
        this.loading = false
      }
    },
    async setFilter(filter: TaskStatus | 'all') {
      this.filter = filter
      await this.refresh()
    },
    async addTask(payload: TaskCreate) {
      await taskService.create(payload)
      this.mode = getMode()
      await this.refresh()
    },
    async updateTask(id: number, payload: TaskUpdate) {
      await taskService.update(id, payload)
      await this.refresh()
    },
    async deleteTask(id: number) {
      await taskService.remove(id)
      await this.refresh()
    },
  },
})
