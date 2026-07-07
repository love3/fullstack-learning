# Frontend Architecture

> From "zero" (what is a component) to "hero" (micro-frontends, module
> federation, rendering trade-offs). Examples use React/TypeScript, but the
> principles apply to Vue, Angular, Svelte, and Solid.

---

## Table of contents
1. [What frontend architecture means](#1-what-frontend-architecture-means)
2. [Component architecture](#2-component-architecture)
3. [State management patterns](#3-state-management-patterns)
4. [Rendering strategies: CSR / SSR / SSG / ISR](#4-rendering-strategies-csr--ssr--ssg--isr)
5. [The API / service layer](#5-the-api--service-layer)
6. [Folder structure](#6-folder-structure)
7. [Design systems](#7-design-systems)
8. [Performance](#8-performance)
9. [Micro-frontends & module federation](#9-micro-frontends--module-federation)
10. [Interview questions](#10-interview-questions)

---

## 1. What frontend architecture means

Frontend architecture is the set of decisions about **how UI code is
structured, how data flows, how it is rendered, and how it scales** as teams
and features grow. The goals:

- **Predictability** — data flows in one direction, side effects are contained.
- **Reusability** — components and logic are composed, not copy-pasted.
- **Performance** — fast initial load and smooth interaction.
- **Maintainability** — a new engineer can find and change things safely.

```
        ┌─────────────────────────────────────────────┐
        │                 Presentation                 │  ← components, styling
        ├─────────────────────────────────────────────┤
        │              State management                 │  ← store, hooks
        ├─────────────────────────────────────────────┤
        │            Service / API layer                │  ← fetch, cache, DTOs
        ├─────────────────────────────────────────────┤
        │           Cross-cutting (auth, i18n)          │
        └─────────────────────────────────────────────┘
```

---

## 2. Component architecture

### Presentational vs container components
- **Presentational (dumb)**: receive props, render UI, no data fetching.
- **Container (smart)**: fetch data, hold state, pass props down.

Modern React blurs this with hooks, but the *separation of concerns* remains
valuable: keep rendering pure and side effects in hooks/services.

```tsx
// Presentational: pure, easy to test, reusable
function TaskItem({ task, onToggle }: { task: Task; onToggle: (id: string) => void }) {
  return (
    <li>
      <input type="checkbox" checked={task.done} onChange={() => onToggle(task.id)} />
      <span>{task.title}</span>
    </li>
  );
}

// Container: owns data + behavior
function TaskListContainer() {
  const { tasks, toggle } = useTasks();       // custom hook -> service layer
  return <ul>{tasks.map(t => <TaskItem key={t.id} task={t} onToggle={toggle} />)}</ul>;
}
```

### Composition over inheritance
Prefer composing small components and passing `children`/render-props over deep
class hierarchies.

### Atomic Design
A vocabulary for a component hierarchy:

```
Atoms       → Button, Input, Icon           (indivisible)
Molecules   → SearchBox (Input + Button)    (small groups)
Organisms   → Header, TaskList              (sections)
Templates   → PageLayout                    (structure, no data)
Pages       → TasksPage                     (real data bound)
```

```mermaid
flowchart TD
    A[Atoms] --> M[Molecules]
    M --> O[Organisms]
    O --> T[Templates]
    T --> P[Pages]
```

### Component design rules of thumb
- **Single responsibility**: one reason to change per component.
- **Props are the contract**: keep them minimal and typed.
- **Lift state up** only as far as needed; colocate state with usage otherwise.
- **Controlled vs uncontrolled**: prefer controlled inputs for predictability.

---

## 3. State management patterns

### Categories of state
| Type | Example | Where it lives |
|------|---------|----------------|
| **Local UI state** | dropdown open, form input | component `useState` |
| **Shared/client state** | current user, theme | context / store |
| **Server cache state** | fetched tasks | React Query / SWR / RTK Query |
| **URL state** | filters, page number | router / query params |

> A common mistake is dumping *server cache state* into Redux. Tools like
> **React Query** / **SWR** handle caching, revalidation, and dedup for you.

### Flux / Redux (unidirectional data flow)

```mermaid
flowchart LR
    V[View] -->|dispatch action| A[Action]
    A --> R[Reducer]
    R --> S[(Store)]
    S -->|new state| V
```

```ts
// Redux Toolkit slice
import { createSlice, PayloadAction } from '@reduxjs/toolkit';

interface TasksState { items: Task[]; }
const slice = createSlice({
  name: 'tasks',
  initialState: { items: [] } as TasksState,
  reducers: {
    added: (state, action: PayloadAction<Task>) => { state.items.push(action.payload); },
    toggled: (state, action: PayloadAction<string>) => {
      const t = state.items.find(t => t.id === action.payload);
      if (t) t.done = !t.done;              // Immer makes this immutable under the hood
    },
  },
});
export const { added, toggled } = slice.actions;
export default slice.reducer;
```

**Why unidirectional flow?** State changes are traceable (action log → time-travel
debugging), and rendering becomes a pure function of state.

### Atomic state (Recoil / Jotai / Zustand)
Instead of one big store, define **atoms** — small independent units of state.
Components subscribe only to the atoms they use, reducing re-renders.

```ts
// Jotai
import { atom, useAtom } from 'jotai';
const filterAtom = atom<'all' | 'active' | 'done'>('all');
function Filter() {
  const [filter, setFilter] = useAtom(filterAtom);
  // ...
}
```

### Choosing a state solution
```
Small app / mostly server data   → React Query + useState/Context
Complex client logic, many teams → Redux Toolkit (structured, devtools)
Fine-grained reactive state      → Jotai / Recoil / Zustand / Signals
```

### Context pitfalls
`React.Context` is for **low-frequency** global values (theme, locale, auth).
Putting rapidly-changing state in Context re-renders all consumers. Use a store
with selectors for high-frequency updates.

---

## 4. Rendering strategies: CSR / SSR / SSG / ISR

```mermaid
flowchart TD
    subgraph CSR
      A1[Server sends empty HTML + JS bundle] --> A2[Browser runs JS] --> A3[Fetch data] --> A4[Render]
    end
    subgraph SSR
      B1[Server renders HTML per request] --> B2[Browser shows HTML] --> B3[Hydrate JS]
    end
    subgraph SSG
      C1[Build-time HTML generation] --> C2[Serve static file from CDN]
    end
```

| Strategy | HTML produced | Best for | Trade-off |
|----------|---------------|----------|-----------|
| **CSR** (Client-Side Rendering) | at runtime in browser | dashboards behind login | slow first paint, poor SEO |
| **SSR** (Server-Side Rendering) | per request on server | dynamic, SEO-critical | server cost, TTFB |
| **SSG** (Static Site Generation) | at build time | blogs, docs, marketing | rebuild to update |
| **ISR** (Incremental Static Regeneration) | build + on-demand refresh | large catalogs | eventual freshness |

### Key metrics
- **TTFB** — Time To First Byte.
- **FCP / LCP** — First / Largest Contentful Paint.
- **TTI** — Time To Interactive.
- **CLS** — Cumulative Layout Shift.
- **INP** — Interaction to Next Paint (replaced FID as a Core Web Vital).

### Hydration
SSR/SSG send HTML, then JS "hydrates" it (attaches event listeners). **Partial
hydration** and **React Server Components (RSC)** reduce the JS shipped by
rendering non-interactive parts on the server only.

```
Full hydration:  ship all component JS, hydrate everything (heavy)
Islands:         hydrate only interactive "islands" (Astro, Fresh)
RSC:             server components never ship JS; client components do
```

### Streaming SSR
Server flushes HTML in chunks (`renderToPipeableStream`), so the browser paints
above-the-fold content before slow data resolves (React `<Suspense>`).

---

## 5. The API / service layer

Keep network access **out of components**. Centralize it so you can add auth,
retries, caching, error mapping, and telemetry in one place.

```mermaid
flowchart LR
    C[Component] --> H[Custom hook useTasks] --> S[taskService] --> HTTP[http client] --> API[(REST API)]
```

```ts
// http client: cross-cutting concerns live here
const http = {
  async request<T>(path: string, init?: RequestInit): Promise<T> {
    const res = await fetch(`/api${path}`, {
      ...init,
      headers: { 'Content-Type': 'application/json', ...authHeader(), ...init?.headers },
    });
    if (!res.ok) throw await toApiError(res);   // map HTTP -> typed error
    return res.status === 204 ? (undefined as T) : res.json();
  },
};

// service: domain-specific, returns typed data (DTO -> model mapping)
export const taskService = {
  list: () => http.request<Task[]>('/tasks'),
  create: (input: NewTask) => http.request<Task>('/tasks', { method: 'POST', body: JSON.stringify(input) }),
  toggle: (id: string) => http.request<Task>(`/tasks/${id}/toggle`, { method: 'POST' }),
};

// hook: binds service to React, adds caching/revalidation
function useTasks() {
  const qc = useQueryClient();
  const { data: tasks = [] } = useQuery(['tasks'], taskService.list);
  const toggle = useMutation(taskService.toggle, {
    onSuccess: () => qc.invalidateQueries(['tasks']),
  }).mutate;
  return { tasks, toggle };
}
```

**Benefits**: components stay declarative; swapping REST→GraphQL touches only the
service; tests mock the service, not `fetch`.

---

## 6. Folder structure

### Feature-based (scales best)
Group by **feature/domain**, not by file type. Colocation reduces "shotgun
surgery".

```
src/
├── app/                      # app shell, routing, providers
│   ├── App.tsx
│   ├── router.tsx
│   └── store.ts
├── features/
│   ├── tasks/
│   │   ├── components/       # TaskItem, TaskList
│   │   ├── hooks/            # useTasks
│   │   ├── services/         # taskService, DTO mappers
│   │   ├── state/            # tasksSlice / atoms
│   │   ├── types.ts
│   │   └── index.ts          # public API of the feature (barrel)
│   └── auth/
├── shared/                   # reusable across features
│   ├── ui/                   # design-system components (Button, Input)
│   ├── lib/                  # http client, utils
│   └── hooks/
└── assets/
```

**Rule:** features may import from `shared/`, but not from each other's
internals — only via their `index.ts` public API. This keeps boundaries clean
(a frontend echo of the backend's [dependency rule](./clean-architecture-layering.md)).

---

## 7. Design systems

A **design system** = shared UI components + design tokens + guidelines, so many
teams build a consistent product.

```
Design tokens (JSON)  →  Themed primitives  →  Components  →  Patterns  →  Apps
  colors, spacing,        Box, Text, Stack       Button        Forms
  radii, typography
```

- **Tokens**: single source of truth (`--color-primary: #2563eb`) consumed by
  CSS variables / Tailwind / styled-system.
- **Headless components** (Radix, Headless UI): behavior + a11y without styles;
  you skin them with tokens.
- **Documentation**: Storybook for isolated component development and visual
  regression testing.
- **Accessibility (a11y)**: semantic HTML, ARIA where needed, keyboard nav,
  color contrast — bake it into the primitives so every consumer inherits it.

---

## 8. Performance

### Bundle size & code splitting
```tsx
// Route-level lazy loading: each route becomes its own chunk
const TasksPage = React.lazy(() => import('./features/tasks/TasksPage'));

<Suspense fallback={<Spinner />}>
  <Route path="/tasks" element={<TasksPage />} />
</Suspense>
```

### Techniques
| Technique | What it does |
|-----------|--------------|
| **Code splitting** | Break bundle into route/feature chunks loaded on demand. |
| **Lazy loading** | Defer components, images (`loading="lazy"`), and data. |
| **Tree shaking** | Bundler drops unused exports (needs ES modules). |
| **Memoization** | `React.memo`, `useMemo`, `useCallback` to cut re-renders. |
| **Virtualization** | Render only visible list rows (react-window). |
| **Prefetching** | Load next-likely route/data on hover/idle. |
| **Debounce/throttle** | Limit expensive handlers (search, scroll). |
| **Image optimization** | Responsive `srcset`, modern formats (AVIF/WebP). |
| **Critical CSS** | Inline above-the-fold CSS; defer the rest. |

### Rendering performance
- Avoid unnecessary re-renders: stable references, split contexts, selectors.
- Move heavy computation to `useMemo` or a Web Worker.
- Watch the **waterfall**: parallelize requests; avoid sequential fetch chains.

### Caching on the client
- HTTP caching via `Cache-Control`/`ETag` (see [caching](./caching-strategies.md)).
- Query cache (React Query) with stale-while-revalidate semantics.
- Persist critical state to `localStorage`/IndexedDB for instant reloads.

---

## 9. Micro-frontends & module federation

### Why micro-frontends (MFE)?
Split a large frontend so **independent teams deploy independently**, mirroring
microservices on the backend. Use only when org scale demands it — otherwise the
overhead is not worth it.

```mermaid
flowchart TD
    Shell[Host / Shell app] --> A[Remote: Tasks MFE]
    Shell --> B[Remote: Billing MFE]
    Shell --> C[Remote: Profile MFE]
    A -. shared deps .-> R[(React, design system)]
    B -.-> R
    C -.-> R
```

### Composition approaches
| Approach | How | Notes |
|----------|-----|-------|
| **Build-time** | npm packages | simple, but coupled deploys |
| **Server-side** | edge/SSR composition (fragments) | good SEO, complex infra |
| **Run-time (Module Federation)** | Webpack/Vite loads remote bundles | independent deploys |
| **iframes / Web Components** | strong isolation | integration friction |

### Module Federation (Webpack 5)
The **host** loads code from **remotes** at runtime and shares dependencies.

```js
// webpack.config.js (remote: "tasks")
new ModuleFederationPlugin({
  name: 'tasks',
  filename: 'remoteEntry.js',
  exposes: { './TasksApp': './src/TasksApp' },
  shared: { react: { singleton: true }, 'react-dom': { singleton: true } },
});

// host
new ModuleFederationPlugin({
  name: 'shell',
  remotes: { tasks: 'tasks@https://cdn.example.com/tasks/remoteEntry.js' },
  shared: { react: { singleton: true }, 'react-dom': { singleton: true } },
});

// consume the remote lazily
const TasksApp = React.lazy(() => import('tasks/TasksApp'));
```

### MFE challenges
- **Shared dependency version skew** (`singleton: true` mitigates).
- **Consistent UX** — enforce via a shared design system.
- **Cross-app communication** — custom events, shared store, or URL.
- **Bundle duplication** — dedupe shared libs; monitor total payload.

---

## 10. Interview questions

**Q1. Presentational vs container components — still relevant with hooks?**
The literal pattern is less strict, but the *principle* (separate pure rendering
from side effects/data) endures. Custom hooks now play the "container" role,
keeping components declarative and testable.

**Q2. When would you NOT use Redux?**
When most state is server data (use React Query/SWR), when the app is small
(Context + `useState` suffice), or when you need fine-grained reactivity
(Jotai/Zustand). Redux shines for complex, shared client state with a need for
devtools/time-travel and strict structure.

**Q3. Explain CSR vs SSR vs SSG vs ISR and when to use each.**
CSR: SPA/dashboards behind auth (SEO doesn't matter). SSR: dynamic pages needing
SEO/fresh data (e-commerce PDP). SSG: rarely-changing content (docs, blog). ISR:
large mostly-static sites needing periodic freshness without full rebuilds.

**Q4. What is hydration and why can it be a problem?**
Attaching JS event handlers to server-rendered HTML. It's costly because the
client re-does work; large apps get slow TTI. Mitigations: partial hydration,
islands, React Server Components, streaming SSR.

**Q5. How do you keep re-renders under control in React?**
Colocate state, split contexts, use selectors, memoize expensive
computations/children (`useMemo`/`React.memo`), stabilize callbacks
(`useCallback`), and virtualize long lists.

**Q6. Why put network code in a service layer?**
Centralizes auth, retries, error mapping, caching, and telemetry; keeps
components declarative; makes swapping the transport (REST↔GraphQL) and testing
(mock the service) easy.

**Q7. Feature-based vs type-based folder structure — which and why?**
Feature-based scales better: related code is colocated, boundaries are explicit
(feature exposes a public API), and changes stay local. Type-based (`/components`,
`/reducers`) causes shotgun surgery as the app grows.

**Q8. What problem do micro-frontends solve, and what's the cost?**
They let independent teams build/deploy parts of a large frontend
independently. Costs: shared-dependency management, UX consistency, larger total
payload, cross-app communication, and operational complexity. Use only at
significant org scale.

**Q9. How does Webpack Module Federation work?**
A host app loads remote bundles (`remoteEntry.js`) at runtime and negotiates
shared dependencies (e.g. a singleton React) so remotes and host don't each ship
their own copy. Remotes deploy independently.

**Q10. Name five concrete performance techniques for a large SPA.**
Route-level code splitting, list virtualization, image optimization + lazy
loading, memoization to reduce re-renders, and prefetching next-likely routes.
Bonus: shrink/critical CSS, tree shaking, and HTTP/query caching.

**Q11. How do design tokens help scale a UI?**
They centralize visual decisions (color/spacing/typography) as data consumed by
all components, so theming and rebranding change one source of truth and stay
consistent across apps/teams.

**Q12. What client-side state categories exist and where should each live?**
Local UI (component state), shared client (store/context), server cache (React
Query/SWR), and URL state (router). Mixing server cache into a global store is a
common anti-pattern.
