# React — Zero to Hero

## What is React & why use it

React is a **JavaScript library for building user interfaces** with a component-based, declarative model. You describe *what* the UI should look like for a given state, and React efficiently updates the DOM when state changes (via a virtual DOM diff/reconciliation).

**Why React:**
- Huge ecosystem and job market.
- Component reuse and composition.
- Declarative UI → fewer manual DOM bugs.
- Powers web (React DOM), native (React Native), and SSR frameworks (Next.js, Remix).

**Where it fits:** React is the **frontend** layer of a fullstack app. It renders UI, holds client state, and communicates with a backend via REST/GraphQL. With Next.js it can also render on the server and host API routes.

```
[ Browser: React SPA ] ⇄ HTTP/JSON ⇄ [ API server ] ⇄ [ Database ]
```

---

## Installation & Quick Start

Requires Node.js 18+. Use **Vite** (fast, minimal) or **Next.js** (full framework).

### macOS / Linux

```bash
# Node via nvm (works on both)
curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/master/install.sh | bash
nvm install --lts

# Vite + React + TypeScript
npm create vite@latest my-app -- --template react-ts
cd my-app && npm install && npm run dev

# OR Next.js
npx create-next-app@latest my-next-app
```

Entry point (`main.tsx`):

```tsx
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
)
```

---

## Core Concept 1: JSX

JSX is syntax sugar that compiles to `React.createElement` calls. It looks like HTML but is JavaScript.

```tsx
function Greeting() {
  const name = 'Ada'
  const isVip = true
  return (
    <div className="greeting">        {/* className, not class */}
      <h1>Hello, {name}!</h1>          {/* {} embeds JS expressions */}
      {isVip && <span>⭐ VIP</span>}    {/* conditional rendering */}
      {isVip ? <p>Welcome back</p> : <p>Welcome</p>}
      <ul>
        {['a', 'b'].map((x) => <li key={x}>{x}</li>)}  {/* lists need key */}
      </ul>
    </div>
  )
}
```

**Rules:** return a single root (or a `<>…</>` Fragment), use `className`/`htmlFor`, close all tags, use `camelCase` event handlers (`onClick`).

---

## Core Concept 2: Components & Props

Components are functions returning JSX. Props are read-only inputs.

```tsx
type ButtonProps = {
  label: string
  variant?: 'primary' | 'secondary'
  onClick: () => void
}

function Button({ label, variant = 'primary', onClick }: ButtonProps) {
  return <button className={variant} onClick={onClick}>{label}</button>
}

// children prop for composition
function Card({ children }: { children: React.ReactNode }) {
  return <div className="card">{children}</div>
}

// Usage
<Card>
  <Button label="Save" onClick={() => console.log('saved')} />
</Card>
```

**Props are immutable** — never mutate them; pass callbacks up to change parent state.

---

## Core Concept 3: `useState`

State is data that changes over time and triggers re-render.

```tsx
import { useState } from 'react'

function Counter() {
  const [count, setCount] = useState(0)          // [value, setter]

  return (
    <>
      <p>{count}</p>
      <button onClick={() => setCount(count + 1)}>+1</button>
      {/* Functional update — use when new state depends on old */}
      <button onClick={() => setCount((c) => c + 1)}>+1 safe</button>
    </>
  )
}
```

Objects/arrays must be replaced immutably:

```tsx
const [user, setUser] = useState({ name: 'Ada', age: 30 })
setUser((prev) => ({ ...prev, age: 31 }))          // spread + override

const [items, setItems] = useState<string[]>([])
setItems((prev) => [...prev, 'new'])               // never prev.push()
```

**Pitfall:** state updates are asynchronous and batched. Reading `count` right after `setCount` returns the old value.

---

## Core Concept 4: `useEffect`

`useEffect` runs side effects (data fetching, subscriptions, DOM) after render.

```tsx
import { useEffect, useState } from 'react'

function UserList() {
  const [users, setUsers] = useState([])

  // Runs after mount (empty deps) + cleanup on unmount
  useEffect(() => {
    const controller = new AbortController()
    fetch('/api/users', { signal: controller.signal })
      .then((r) => r.json())
      .then(setUsers)
      .catch((e) => { if (e.name !== 'AbortError') console.error(e) })

    return () => controller.abort()   // cleanup
  }, [])                              // [] = run once

  return <ul>{users.map((u) => <li key={u.id}>{u.name}</li>)}</ul>
}
```

Dependency array behavior:

```tsx
useEffect(fn)            // runs after EVERY render
useEffect(fn, [])        // runs once after mount
useEffect(fn, [a, b])    // runs when a or b changes
```

Effect with cleanup for subscriptions/timers:

```tsx
useEffect(() => {
  const id = setInterval(() => setTick((t) => t + 1), 1000)
  return () => clearInterval(id)     // prevent leaks
}, [])
```

**Pitfalls:** missing dependencies cause stale closures; forgetting cleanup causes leaks. In dev, StrictMode intentionally double-invokes effects to surface bugs.

---

## Core Concept 5: `useMemo` & `useCallback`

Memoize expensive values/functions to avoid recomputation and unnecessary child re-renders.

```tsx
import { useMemo, useCallback, useState } from 'react'

function List({ items }: { items: number[] }) {
  const [query, setQuery] = useState('')

  // useMemo: cache a computed value; recompute only when deps change
  const sorted = useMemo(() => {
    console.log('sorting…')
    return [...items].sort((a, b) => a - b)
  }, [items])

  // useCallback: cache a function identity so memoized children don't re-render
  const handleClick = useCallback((id: number) => {
    console.log('clicked', id)
  }, [])

  return <Child data={sorted} onClick={handleClick} />
}

// React.memo skips re-render if props are shallow-equal
const Child = React.memo(function Child({ data, onClick }) {
  return <>{data.length}</>
})
```

**Rule of thumb:** don't memoize everything — measure first. Use `useMemo`/`useCallback` for genuinely expensive work or to stabilize props passed to `React.memo` children.

---

## Core Concept 6: `useRef`

`useRef` holds a mutable value that persists across renders **without** triggering re-render. Also used to reference DOM nodes.

```tsx
import { useRef, useEffect } from 'react'

function TextInput() {
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    inputRef.current?.focus()      // access DOM node
  }, [])

  return <input ref={inputRef} />
}

// Storing mutable data (e.g., previous value, timer id)
function Timer() {
  const countRef = useRef(0)       // .current survives renders, no re-render
  const idRef = useRef<number>()
  // ...
}
```

**`useRef` vs `useState`:** changing `ref.current` does NOT re-render; changing state does.

---

## Core Concept 7: `useContext`

Context shares data across the tree without prop drilling.

```tsx
import { createContext, useContext, useState } from 'react'

type Theme = 'light' | 'dark'
const ThemeContext = createContext<{
  theme: Theme
  toggle: () => void
}>({ theme: 'light', toggle: () => {} })

function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setTheme] = useState<Theme>('light')
  const toggle = () => setTheme((t) => (t === 'light' ? 'dark' : 'light'))
  return (
    <ThemeContext.Provider value={{ theme, toggle }}>
      {children}
    </ThemeContext.Provider>
  )
}

function ThemedButton() {
  const { theme, toggle } = useContext(ThemeContext)   // consume
  return <button onClick={toggle}>Theme: {theme}</button>
}
```

**Pitfall:** every context value change re-renders all consumers — split contexts or memoize the value to limit re-renders.

---

## Core Concept 8: `useReducer`

For complex state logic with multiple sub-values or transitions.

```tsx
import { useReducer } from 'react'

type State = { count: number }
type Action = { type: 'inc' } | { type: 'dec' } | { type: 'set'; value: number }

function reducer(state: State, action: Action): State {
  switch (action.type) {
    case 'inc': return { count: state.count + 1 }
    case 'dec': return { count: state.count - 1 }
    case 'set': return { count: action.value }
    default: return state
  }
}

function Counter() {
  const [state, dispatch] = useReducer(reducer, { count: 0 })
  return (
    <>
      <p>{state.count}</p>
      <button onClick={() => dispatch({ type: 'inc' })}>+</button>
      <button onClick={() => dispatch({ type: 'set', value: 10 })}>=10</button>
    </>
  )
}
```

Use `useReducer` when: state transitions are complex, the next state depends on the previous, or you want to centralize update logic.

---

## Core Concept 9: Custom Hooks

Extract reusable stateful logic into functions named `useX`.

```tsx
// useFetch.ts
import { useState, useEffect } from 'react'

function useFetch<T>(url: string) {
  const [data, setData] = useState<T | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<Error | null>(null)

  useEffect(() => {
    let active = true
    setLoading(true)
    fetch(url)
      .then((r) => r.json())
      .then((d) => active && setData(d))
      .catch((e) => active && setError(e))
      .finally(() => active && setLoading(false))
    return () => { active = false }
  }, [url])

  return { data, loading, error }
}

// Usage
function Users() {
  const { data, loading } = useFetch<User[]>('/api/users')
  if (loading) return <p>Loading…</p>
  return <ul>{data?.map((u) => <li key={u.id}>{u.name}</li>)}</ul>
}
```

A `useLocalStorage` hook:

```tsx
function useLocalStorage<T>(key: string, initial: T) {
  const [value, setValue] = useState<T>(() => {
    const stored = localStorage.getItem(key)
    return stored ? JSON.parse(stored) : initial
  })
  useEffect(() => {
    localStorage.setItem(key, JSON.stringify(value))
  }, [key, value])
  return [value, setValue] as const
}
```

**Rules of hooks:** only call hooks at the top level (not in loops/conditions), and only from React functions/custom hooks.

---

## Core Concept 10: State Management

### Context API (built-in)
Good for low-frequency global data (theme, auth user, locale). Not ideal for high-frequency updates (perf).

### Redux Toolkit (RTK)
The modern, batteries-included Redux. Install: `npm i @reduxjs/toolkit react-redux`.

```ts
// store/counterSlice.ts
import { createSlice, PayloadAction, configureStore } from '@reduxjs/toolkit'

const counterSlice = createSlice({
  name: 'counter',
  initialState: { value: 0 },
  reducers: {
    increment: (s) => { s.value += 1 },          // Immer lets you "mutate"
    addBy: (s, a: PayloadAction<number>) => { s.value += a.payload }
  }
})
export const { increment, addBy } = counterSlice.actions

export const store = configureStore({
  reducer: { counter: counterSlice.reducer }
})
export type RootState = ReturnType<typeof store.getState>
export type AppDispatch = typeof store.dispatch
```

```tsx
// App
import { Provider, useSelector, useDispatch } from 'react-redux'
import { store, increment, RootState } from './store'

function Counter() {
  const value = useSelector((s: RootState) => s.counter.value)
  const dispatch = useDispatch()
  return <button onClick={() => dispatch(increment())}>{value}</button>
}

// <Provider store={store}><Counter /></Provider>
```

Async with `createAsyncThunk`:

```ts
import { createAsyncThunk } from '@reduxjs/toolkit'
export const fetchUsers = createAsyncThunk('users/fetch', async () => {
  const res = await fetch('/api/users')
  return res.json()
})
// handle in slice via extraReducers(builder => builder.addCase(fetchUsers.fulfilled, …))
```

### Zustand (minimal)
Install: `npm i zustand`.

```ts
import { create } from 'zustand'

type Store = {
  count: number
  inc: () => void
  reset: () => void
}
export const useStore = create<Store>((set) => ({
  count: 0,
  inc: () => set((s) => ({ count: s.count + 1 })),
  reset: () => set({ count: 0 })
}))

// Component — no Provider needed
function Counter() {
  const count = useStore((s) => s.count)   // selector → only re-renders on change
  const inc = useStore((s) => s.inc)
  return <button onClick={inc}>{count}</button>
}
```

**Choosing:** Context for small shared state; Zustand for simple/medium global state; Redux Toolkit for large apps needing middleware, devtools, and strict patterns. Also consider **TanStack Query** for *server* state (caching, refetch).

---

## Core Concept 11: React Router

Install: `npm i react-router-dom`.

```tsx
import {
  createBrowserRouter, RouterProvider, Link, useParams,
  useNavigate, Outlet
} from 'react-router-dom'

function Layout() {
  return (
    <>
      <nav><Link to="/">Home</Link> <Link to="/users/1">User</Link></nav>
      <Outlet />          {/* nested routes render here */}
    </>
  )
}

function User() {
  const { id } = useParams()
  const navigate = useNavigate()
  return <button onClick={() => navigate('/')}>User {id}</button>
}

const router = createBrowserRouter([
  {
    path: '/',
    element: <Layout />,
    children: [
      { index: true, element: <Home /> },
      { path: 'users/:id', element: <User /> },
      { path: '*', element: <NotFound /> }
    ]
  }
])

export default function App() {
  return <RouterProvider router={router} />
}
```

---

## Core Concept 12: Performance Optimization

- **`React.memo`** — skip re-render when props are unchanged.
- **`useMemo`/`useCallback`** — stabilize values/functions.
- **Code splitting** with `React.lazy` + `Suspense`.
- **Key stability** in lists.
- **Virtualization** (`react-window`) for long lists.
- Avoid inline object/array literals as props to memoized children.

```tsx
import { lazy, Suspense } from 'react'
const Dashboard = lazy(() => import('./Dashboard'))

function App() {
  return (
    <Suspense fallback={<p>Loading…</p>}>
      <Dashboard />
    </Suspense>
  )
}
```

Profiling: use the React DevTools Profiler to find wasted renders.

---

## Core Concept 13: Suspense & Concurrent Features

```tsx
// useTransition: keep UI responsive during heavy updates
import { useTransition, useState } from 'react'

function Search() {
  const [isPending, startTransition] = useTransition()
  const [results, setResults] = useState<string[]>([])

  function onChange(q: string) {
    startTransition(() => {
      setResults(expensiveFilter(q))   // marked as non-urgent
    })
  }
  return <>{isPending && <Spinner />}{/* … */}</>
}
```

`Suspense` also powers data fetching in frameworks (Next.js Server Components) and lazy loading.

---

## Core Concept 14: Testing

Use **Vitest/Jest** + **React Testing Library (RTL)**.

```bash
npm i -D vitest @testing-library/react @testing-library/user-event @testing-library/jest-dom jsdom
```

```tsx
// Counter.test.tsx
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, it, expect } from 'vitest'
import Counter from './Counter'

describe('Counter', () => {
  it('increments when clicked', async () => {
    render(<Counter />)
    const btn = screen.getByRole('button', { name: /\+1/i })
    expect(screen.getByText('0')).toBeInTheDocument()
    await userEvent.click(btn)
    expect(screen.getByText('1')).toBeInTheDocument()
  })
})
```

Mocking fetch:

```tsx
import { vi } from 'vitest'
global.fetch = vi.fn(() =>
  Promise.resolve({ json: () => Promise.resolve([{ id: 1, name: 'Ada' }]) })
) as any
```

Testing hooks:

```tsx
import { renderHook, act } from '@testing-library/react'
import { useCounter } from './useCounter'

const { result } = renderHook(() => useCounter())
act(() => result.current.increment())
expect(result.current.count).toBe(1)
```

**RTL philosophy:** test behavior the way a user experiences it — query by role/label/text, not by implementation details.

---

## Best Practices

- Keep components small and focused; lift state only as high as needed.
- Prefer functional updates when new state depends on old.
- Update state immutably (spread, map/filter).
- Give lists stable, unique `key`s.
- Co-locate state near where it's used; use global stores sparingly.
- Extract logic into custom hooks.
- Use TanStack Query for server state instead of hand-rolled `useEffect` fetching.
- Type props/state with TypeScript.

## Common Pitfalls

- Missing/incorrect `useEffect` dependencies → stale data or infinite loops.
- Mutating state directly (`arr.push`, `obj.x = …`).
- Using array index as `key` for dynamic lists.
- Overusing Context for frequently changing data.
- Forgetting effect cleanup → memory leaks.
- Premature memoization adding complexity without measured benefit.

---

## Cheat Sheet

```text
useState(init)              -> [value, setValue]   (re-renders)
useEffect(fn, deps)         -> side effects + cleanup return
useRef(init)                -> {current} mutable, no re-render
useMemo(fn, deps)           -> cached value
useCallback(fn, deps)       -> cached function identity
useContext(Ctx)             -> read provided value
useReducer(reducer, init)   -> [state, dispatch]
useTransition()             -> [isPending, startTransition]
React.memo(Comp)            -> skip re-render on equal props
lazy(() => import())        -> code-split component
```

Deps: `[]` once, `[a]` on a change, none = every render.

---

## Interview Questions

**1. What is the virtual DOM and reconciliation?**
The virtual DOM is a lightweight in-memory tree of React elements. On state change, React builds a new tree, diffs it against the previous one (reconciliation), and applies the minimal set of real DOM mutations. Keys help it match list items efficiently.

**2. Difference between state and props?**
Props are read-only inputs passed from a parent; state is internal, mutable data owned by a component. Changing either triggers a re-render, but only the owner can update its own state.

**3. Explain the dependency array in `useEffect`.**
It controls when the effect re-runs: `[]` runs once after mount, `[a,b]` runs when those values change, and omitting it runs after every render. Missing dependencies cause stale closures.

**4. `useMemo` vs `useCallback`?**
`useMemo` caches the *result* of a computation; `useCallback` caches a *function reference*. `useCallback(fn, deps)` equals `useMemo(() => fn, deps)`. Both help avoid unnecessary work/re-renders.

**5. Why not mutate state directly?**
React compares references to decide re-renders. Mutating in place keeps the same reference, so React may skip updates. Always create new objects/arrays.

**6. What are the rules of hooks?**
Call hooks only at the top level (never in conditions, loops, or nested functions) and only from React function components or custom hooks. This keeps hook call order stable across renders.

**7. When would you use `useReducer` over `useState`?**
When state is complex, has many interrelated fields, or the next state depends on the previous through well-defined actions — centralizing logic in a reducer improves readability and testability.

**8. How does Context work and what's its downside?**
A Provider supplies a value consumed by any descendant via `useContext`, avoiding prop drilling. Downside: any value change re-renders all consumers, so it's poor for high-frequency updates.

**9. What is `React.memo`?**
A higher-order component that memoizes a component, skipping re-render when its props are shallow-equal to the previous render. Combine with `useCallback`/`useMemo` for stable prop references.

**10. Redux Toolkit vs Zustand vs Context?**
Context is built-in for simple shared state. Zustand is a tiny hook-based store, minimal boilerplate. Redux Toolkit suits large apps needing middleware, strict patterns, time-travel devtools, and structured async flows.

**11. What is code splitting and how do you do it in React?**
Splitting the bundle so code loads on demand, reducing initial load. Use `React.lazy(() => import('./X'))` wrapped in `<Suspense fallback={…}>`, often at route boundaries.

**12. What is StrictMode?**
A development-only wrapper that highlights problems: it double-invokes certain functions (renders, effects) to surface impure logic and missing cleanup. It renders nothing in production.

**13. Controlled vs uncontrolled components?**
Controlled inputs derive their value from React state (`value` + `onChange`). Uncontrolled inputs keep their own DOM state, accessed via a ref. Controlled is preferred for validation and single source of truth.

**14. What is server state and why use TanStack Query?**
Server state is data owned by the backend (fetched, cached, potentially stale). Libraries like TanStack Query handle caching, deduping, background refetch, and invalidation better than manual `useEffect` fetching.

**15. How do you optimize a slow React list?**
Provide stable keys, memoize row components with `React.memo`, stabilize callbacks with `useCallback`, avoid inline props, and use windowing/virtualization (`react-window`) to render only visible rows.
