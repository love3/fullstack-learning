import { STATUS_ORDER, STATUS_LABELS, type Task, type TaskStatus } from '../types/task'

interface Props {
  task: Task
  onUpdate: (id: number, payload: { status?: TaskStatus }) => Promise<void>
  onDelete: (id: number) => Promise<void>
}

export function TaskItem({ task, onUpdate, onDelete }: Props) {
  return (
    <li className={`task-item status-${task.status}`}>
      <div className="task-main">
        <span className="task-title">{task.title}</span>
        {task.description && <span className="task-desc">{task.description}</span>}
      </div>
      <div className="task-actions">
        <select
          aria-label={`Status for ${task.title}`}
          value={task.status}
          onChange={(e) => onUpdate(task.id, { status: e.target.value as TaskStatus })}
        >
          {STATUS_ORDER.map((s) => (
            <option key={s} value={s}>
              {STATUS_LABELS[s]}
            </option>
          ))}
        </select>
        <button className="danger" onClick={() => onDelete(task.id)} aria-label={`Delete ${task.title}`}>
          ✕
        </button>
      </div>
    </li>
  )
}
