// State-management layer — a custom hook encapsulating task state + actions.
// Components consume this and never call the service/API directly.
import { useCallback, useEffect, useState } from 'react'
import { detectMode, getMode, taskService, type Mode } from '../services/taskService'
import type { Task, TaskCreate, TaskStatus, TaskUpdate } from '../types/task'

export function useTasks() {
  const [tasks, setTasks] = useState<Task[]>([])
  const [filter, setFilter] = useState<TaskStatus | 'all'>('all')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [mode, setMode] = useState<Mode>('api')

  const refresh = useCallback(async (status: TaskStatus | 'all') => {
    setLoading(true)
    setError(null)
    try {
      const data = await taskService.list(status === 'all' ? undefined : status)
      setTasks(data)
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    detectMode().then((m) => {
      setMode(m)
      void refresh('all')
    })
  }, [refresh])

  useEffect(() => {
    void refresh(filter)
  }, [filter, refresh])

  const addTask = useCallback(
    async (payload: TaskCreate) => {
      await taskService.create(payload)
      setMode(getMode())
      await refresh(filter)
    },
    [filter, refresh],
  )

  const updateTask = useCallback(
    async (id: number, payload: TaskUpdate) => {
      await taskService.update(id, payload)
      await refresh(filter)
    },
    [filter, refresh],
  )

  const deleteTask = useCallback(
    async (id: number) => {
      await taskService.remove(id)
      await refresh(filter)
    },
    [filter, refresh],
  )

  return {
    tasks,
    filter,
    setFilter,
    loading,
    error,
    mode,
    addTask,
    updateTask,
    deleteTask,
  }
}
