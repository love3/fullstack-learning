import { STATUS_LABELS, STATUS_ORDER, type TaskStatus } from '../types/task'

interface Props {
  value: TaskStatus | 'all'
  onChange: (value: TaskStatus | 'all') => void
}

export function StatusFilter({ value, onChange }: Props) {
  const options: (TaskStatus | 'all')[] = ['all', ...STATUS_ORDER]
  return (
    <div className="filter" role="tablist" aria-label="Filter tasks by status">
      {options.map((opt) => (
        <button
          key={opt}
          role="tab"
          aria-selected={value === opt}
          className={value === opt ? 'chip active' : 'chip'}
          onClick={() => onChange(opt)}
        >
          {opt === 'all' ? 'All' : STATUS_LABELS[opt]}
        </button>
      ))}
    </div>
  )
}
