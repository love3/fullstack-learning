import type { Task, TaskStatus } from '../types/task'
import { TaskItem } from './TaskItem'

interface Props {
  tasks: Task[]
  loading: boolean
  onUpdate: (id: number, payload: { status?: TaskStatus }) => Promise<void>
  onDelete: (id: number) => Promise<void>
}

export function TaskList({ tasks, loading, onUpdate, onDelete }: Props) {
  if (loading) return <p className="muted">Loading…</p>
  if (tasks.length === 0) return <p className="muted">No tasks yet. Add one above!</p>
  return (
    <ul className="task-list">
      {tasks.map((task) => (
        <TaskItem key={task.id} task={task} onUpdate={onUpdate} onDelete={onDelete} />
      ))}
    </ul>
  )
}
