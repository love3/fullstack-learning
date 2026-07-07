// Composition root — wires the presentation components to the useTasks hook.
import { useTasks } from './hooks/useTasks'
import { TaskForm } from './components/TaskForm'
import { StatusFilter } from './components/StatusFilter'
import { TaskList } from './components/TaskList'
import './App.css'

export default function App() {
  const { tasks, filter, setFilter, loading, error, mode, addTask, updateTask, deleteTask } =
    useTasks()

  return (
    <div className="app">
      <header className="app-header">
        <h1>Task Manager <span className="badge">React</span></h1>
        <p className="subtitle">
          Layered-architecture demo · components → hook → service → API
        </p>
        {mode === 'offline' && (
          <div className="banner" role="status">
            Demo mode: no backend detected — data is stored in your browser
            (localStorage). Run the Python API locally to enable the real backend.
          </div>
        )}
      </header>

      <main>
        <TaskForm onCreate={addTask} />
        <StatusFilter value={filter} onChange={setFilter} />
        {error && <p className="error">Error: {error}</p>}
        <TaskList
          tasks={tasks}
          loading={loading}
          onUpdate={updateTask}
          onDelete={deleteTask}
        />
      </main>

      <footer className="app-footer">
        <a href="../">← Back to demos</a>
        <span>{mode === 'api' ? 'Connected to API' : 'Offline demo'}</span>
      </footer>
    </div>
  )
}
