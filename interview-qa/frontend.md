# Frontend Interview Q&A

Covers HTML/CSS, JavaScript/TypeScript, React & Vue, the browser/DOM,
performance, accessibility, state management, and bundling. Grouped by
sub-topic, with difficulty tags on each question.

---

## Table of Contents

1. [HTML & CSS](#html--css)
2. [JavaScript & TypeScript](#javascript--typescript)
3. [React](#react)
4. [Vue](#vue)
5. [Browser & DOM](#browser--dom)
6. [Performance](#performance)
7. [Accessibility](#accessibility)
8. [State Management](#state-management)
9. [Bundling & Tooling](#bundling--tooling)

---

## HTML & CSS

### Q1 (Junior). What is semantic HTML and why does it matter?

**Answer.** Semantic HTML uses elements that describe their meaning
(`<header>`, `<nav>`, `<main>`, `<article>`, `<section>`, `<footer>`, `<button>`)
rather than generic `<div>`/`<span>`. Benefits: accessibility (screen readers
navigate landmarks), SEO, maintainability, and free browser behavior (a
`<button>` is focusable and keyboard-activatable). Use `<button>` for actions
and `<a>` for navigation.

---

### Q2 (Junior). Explain the CSS box model.

**Answer.** Every element is a box: **content → padding → border → margin**
(inside-out). By default `box-sizing: content-box`, so width/height applies to
content only. Setting `box-sizing: border-box` makes width/height include
padding and border — much easier to reason about, so it's a common global reset:

```css
*, *::before, *::after { box-sizing: border-box; }
```

---

### Q3 (Mid). Compare Flexbox and Grid — when do you use each?

**Answer.**

- **Flexbox** — one-dimensional layout (a row *or* a column). Great for
  distributing space along a single axis: nav bars, toolbars, centering.
- **Grid** — two-dimensional layout (rows *and* columns simultaneously). Great
  for page/section layouts and complex alignment.

They compose: a Grid cell can contain a Flex container. Rule of thumb: Grid for
the overall layout, Flexbox for content within a region.

---

### Q4 (Mid). How does CSS specificity work?

**Answer.** Specificity determines which rule wins. It's a tuple
`(inline, IDs, classes/attributes/pseudo-classes, elements/pseudo-elements)`,
compared left to right:

| Selector | Specificity |
|----------|-------------|
| `div` | 0,0,0,1 |
| `.btn` | 0,0,1,0 |
| `#id` | 0,1,0,0 |
| `style=""` (inline) | 1,0,0,0 |
| `!important` | overrides normal cascade |

Ties are broken by source order (later wins). Avoid `!important` and deep ID
selectors; prefer flat, class-based systems (BEM, utility CSS).

---

### Q5 (Mid). Explain positioning: static, relative, absolute, fixed, sticky.

**Answer.**

- **static** — default; in normal flow, ignores top/left.
- **relative** — offset from its normal position; still occupies its space;
  creates a positioning context for children.
- **absolute** — removed from flow; positioned relative to the nearest
  positioned ancestor.
- **fixed** — positioned relative to the viewport; stays on scroll.
- **sticky** — hybrid; behaves relative until a scroll threshold, then "sticks".

---

### Q6 (Senior). What are stacking contexts and how does z-index really work?

**Answer.** `z-index` only orders elements **within the same stacking context**.
A new stacking context is created by, e.g., `position` + `z-index`, `opacity < 1`,
`transform`, `filter`, `will-change`, `isolation: isolate`. A child can never
escape its parent's stacking context, which is why a high `z-index` sometimes
"doesn't work" — it's trapped in a lower-ordered parent context. Debug by
finding which ancestor created a context.

---

### Q7 (Senior). How do you approach responsive design?

**Answer.** Mobile-first with fluid layouts:

- Relative units (`rem`, `%`, `vw/vh`, `ch`) over fixed `px`.
- `min()`, `max()`, `clamp()` for fluid sizing.
- Media queries and, increasingly, **container queries** (style based on parent
  size, enabling truly reusable components).
- Responsive images (`srcset`, `sizes`, `<picture>`).
- Test on real breakpoints driven by content, not device models.

---

## JavaScript & TypeScript

### Q8 (Junior). Explain `var`, `let`, and `const`.

**Answer.**

| | Scope | Hoisting | Reassign | Redeclare |
|-|-------|----------|----------|-----------|
| `var` | function | hoisted, `undefined` | yes | yes |
| `let` | block | TDZ* | yes | no |
| `const` | block | TDZ | no (binding) | no |

*TDZ = Temporal Dead Zone: the variable exists but can't be accessed before its
declaration. Prefer `const` by default, `let` when reassignment is needed, and
avoid `var`. Note `const` prevents reassignment, not mutation of objects.

---

### Q9 (Junior). What is the difference between `==` and `===`?

**Answer.** `==` is loose equality with type coercion (`0 == ""` is `true`);
`===` is strict equality with no coercion (`0 === ""` is `false`). Always prefer
`===` to avoid surprising coercion bugs. Exception: `x == null` is a handy check
for both `null` and `undefined`.

---

### Q10 (Mid). Explain closures with an example.

**Answer.** A closure is a function that retains access to variables from its
lexical scope even after the outer function has returned.

```js
function counter() {
  let count = 0;              // captured variable
  return () => ++count;       // closure over `count`
}
const next = counter();
next(); // 1
next(); // 2
```

Uses: data privacy/encapsulation, memoization, factory functions, event
handlers, and currying. Common gotcha: closures in loops (fixed by `let`'s
per-iteration binding).

---

### Q11 (Mid). Explain the event loop, microtasks, and macrotasks.

**Answer.** JS is single-threaded with an event loop. The call stack runs
synchronous code. Async callbacks queue in:

- **Macrotask queue** — `setTimeout`, `setInterval`, I/O, UI events.
- **Microtask queue** — Promise callbacks, `queueMicrotask`, `MutationObserver`.

After each macrotask, the loop **drains all microtasks** before rendering or the
next macrotask.

```js
console.log('A');
setTimeout(() => console.log('B'));      // macrotask
Promise.resolve().then(() => console.log('C')); // microtask
console.log('D');
// Order: A, D, C, B
```

---

### Q12 (Mid). How does `this` binding work?

**Answer.** `this` depends on how a function is **called**, not defined:

- **Default** — global/`undefined` in strict mode.
- **Implicit** — `obj.method()` → `this` is `obj`.
- **Explicit** — `call`/`apply`/`bind` set `this`.
- **new** — `this` is the new instance.
- **Arrow functions** — no own `this`; they inherit from the enclosing lexical
  scope (great for callbacks, bad for object methods needing dynamic `this`).

---

### Q13 (Mid). Explain prototypal inheritance.

**Answer.** Objects have an internal `[[Prototype]]` link. Property lookups walk
the **prototype chain** until found or `null`. Functions have a `prototype`
object used when called with `new`. `class` syntax is sugar over this. Example:

```js
const animal = { speak() { return 'generic sound'; } };
const dog = Object.create(animal);
dog.speak(); // found on prototype
```

---

### Q14 (Senior). What are Promises and how does `async/await` relate?

**Answer.** A Promise represents an eventual value in one of three states:
pending, fulfilled, rejected. `async/await` is syntactic sugar over Promises:
`await` pauses the async function until the promise settles, making async code
read like synchronous code. Errors propagate via `try/catch`. Run independent
async work concurrently with `Promise.all`:

```js
const [user, orders] = await Promise.all([getUser(), getOrders()]);
```

Use `Promise.allSettled` when you want all results regardless of individual
failures.

---

### Q15 (Senior). What TypeScript features improve code safety and how do generics help?

**Answer.** TS adds static types checked at compile time. Key features: union
& intersection types, discriminated unions, `interface`/`type`, generics,
utility types (`Partial`, `Pick`, `Omit`, `Record`), `readonly`, and strict
null checks. **Generics** let you write reusable, type-safe abstractions:

```ts
function identity<T>(value: T): T { return value; }
interface ApiResponse<T> { data: T; error?: string; }
```

Enable `strict` mode for maximum safety; prefer `unknown` over `any` and narrow
with type guards.

---

### Q16 (Senior). Explain debounce vs. throttle.

**Answer.** Both limit how often a function runs:

- **Debounce** — run only after activity stops for N ms (e.g., search-as-you-type,
  resize end).
- **Throttle** — run at most once per N ms during continuous activity (e.g.,
  scroll handlers, mousemove).

```js
const debounce = (fn, ms) => {
  let t;
  return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); };
};
```

---

## React

### Q17 (Junior). What is the Virtual DOM and why is it useful?

**Answer.** The Virtual DOM is an in-memory representation of the UI. On state
change, React builds a new tree, **diffs** it against the previous one
(reconciliation), and applies the minimal set of real DOM mutations. This
batches updates and avoids expensive direct DOM manipulation. (Note: it's an
optimization/abstraction, not always "faster" than hand-tuned DOM code.)

---

### Q18 (Mid). Explain the `useEffect` hook and its dependency array.

**Answer.** `useEffect` runs side effects after render (data fetching,
subscriptions, DOM manipulation). The dependency array controls when it re-runs:

```js
useEffect(() => { /* runs after every render */ });
useEffect(() => { /* runs once on mount */ }, []);
useEffect(() => { /* runs when userId changes */ }, [userId]);
```

Return a **cleanup function** to tear down subscriptions/timers. Common bugs:
missing dependencies (stale closures), or objects/functions recreated each
render causing loops (fix with `useMemo`/`useCallback` or restructuring).

---

### Q19 (Mid). What are keys in lists and why do they matter?

**Answer.** Keys give elements a stable identity so React can match items across
renders and update efficiently. Use a **stable, unique ID** — never the array
index if the list can reorder/insert/delete, because index keys cause incorrect
state association and subtle bugs (e.g., input values attaching to the wrong
row).

---

### Q20 (Mid). Explain `useMemo`, `useCallback`, and `React.memo`.

**Answer.**

- **`useMemo(fn, deps)`** — memoizes a computed value; recompute only when deps
  change. For expensive calculations.
- **`useCallback(fn, deps)`** — memoizes a function reference; useful to keep
  props stable for memoized children.
- **`React.memo(Component)`** — skips re-render if props are shallow-equal.

Don't over-apply; memoization has its own cost. Profile first — most components
are cheap to re-render.

---

### Q21 (Senior). What causes unnecessary re-renders and how do you fix them?

**Answer.** Causes: parent re-render cascading to children, new object/array/
function props each render, context value changing, unstable keys. Fixes:

- Memoize expensive children (`React.memo`) and stabilize props
  (`useMemo`/`useCallback`).
- Split contexts so unrelated consumers don't re-render.
- Lift state only as high as needed; colocate state.
- Use the React DevTools Profiler to find the actual culprit before optimizing.

---

### Q22 (Senior). Explain the rules of hooks and why they exist.

**Answer.** (1) Only call hooks at the **top level** — not in conditions, loops,
or nested functions. (2) Only call hooks from React functions (components or
custom hooks). React relies on the **call order** of hooks to associate state
between renders; conditional calls would misalign that order. The ESLint plugin
`react-hooks` enforces this and checks effect dependencies.

---

### Q23 (Senior). How do custom hooks help and when would you write one?

**Answer.** Custom hooks extract stateful logic for reuse (e.g., `useFetch`,
`useDebounce`, `useLocalStorage`). They compose built-in hooks and return
values/handlers. Benefits: DRY, testable logic separated from UI, cleaner
components. A hook is just a function starting with `use` that may call other
hooks.

---

## Vue

### Q24 (Junior). How does Vue's reactivity system work?

**Answer.** Vue tracks dependencies when a component renders and re-runs the
render when reactive data changes. Vue 3 uses **Proxies** (`reactive()`,
`ref()`) to intercept get/set, replacing Vue 2's `Object.defineProperty`. `ref`
wraps a primitive (access via `.value`); `reactive` makes an object deeply
reactive. `computed` values are cached and recompute only when dependencies
change.

---

### Q25 (Mid). Compare the Options API and Composition API.

**Answer.**

- **Options API** — organizes code by option type (`data`, `methods`,
  `computed`, `watch`). Approachable, but related logic scatters across options
  in large components.
- **Composition API** (`setup`, `ref`, `reactive`, `computed`) — organizes by
  logical concern and enables reusable **composables**. Better TypeScript
  inference and logic reuse; steeper initial curve.

---

### Q26 (Mid). What are Vue directives and slots?

**Answer.** **Directives** are special attributes (`v-if`, `v-for`, `v-model`,
`v-bind`/`:`, `v-on`/`@`) that apply reactive behavior to the DOM. `v-model`
provides two-way binding. **Slots** enable content projection so parents pass
markup into children; **scoped slots** expose child data to the parent's slot
content, enabling flexible, reusable components.

---

## Browser & DOM

### Q27 (Junior). What is event delegation?

**Answer.** Instead of attaching listeners to many children, attach one listener
to a common parent and use `event.target` to determine the source. Benefits:
fewer listeners (memory/perf), and it works for dynamically added elements.
Relies on **event bubbling** (events propagate from target up to ancestors).

---

### Q28 (Mid). Explain event bubbling and capturing.

**Answer.** DOM events have three phases: **capture** (root → target),
**target**, then **bubble** (target → root). Handlers run in the bubbling phase
by default; pass `{ capture: true }` to `addEventListener` for the capture
phase. `stopPropagation()` halts further travel; `preventDefault()` cancels the
default browser action (they're independent).

---

### Q29 (Mid). Explain the critical rendering path.

**Answer.** Steps the browser takes to paint:

```
HTML → DOM
CSS  → CSSOM
DOM + CSSOM → Render Tree → Layout (reflow) → Paint → Composite
```

CSS is render-blocking; synchronous JS blocks parsing. Optimize by minimizing
critical resources, using `async`/`defer` on scripts, inlining critical CSS, and
avoiding layout thrashing (batch DOM reads/writes).

---

### Q30 (Senior). Compare cookies, localStorage, sessionStorage, and IndexedDB.

**Answer.**

| | Capacity | Sent to server | Lifetime | Sync/Async |
|-|----------|----------------|----------|-----------|
| Cookies | ~4 KB | Yes (every request) | Configurable | Sync |
| localStorage | ~5–10 MB | No | Persistent | Sync |
| sessionStorage | ~5–10 MB | No | Per tab/session | Sync |
| IndexedDB | Large (100s MB+) | No | Persistent | Async |

Use cookies for auth tokens (with `HttpOnly`, `Secure`, `SameSite`), Web Storage
for small client-only prefs, and IndexedDB for large/structured offline data.

---

## Performance

### Q31 (Mid). What are the Core Web Vitals?

**Answer.**

- **LCP (Largest Contentful Paint)** — loading; target < 2.5s.
- **INP (Interaction to Next Paint)** — responsiveness; target < 200ms
  (replaced FID in 2024).
- **CLS (Cumulative Layout Shift)** — visual stability; target < 0.1.

Improve via image/font optimization, reducing main-thread work, code splitting,
and reserving space for dynamic content (width/height, aspect-ratio).

---

### Q32 (Mid). How do you reduce JavaScript bundle size?

**Answer.**

- **Code splitting** — dynamic `import()` and route-based chunks.
- **Tree shaking** — ship only used exports (ES modules, `sideEffects: false`).
- **Lazy loading** — defer below-the-fold/off-route code.
- Analyze with a bundle analyzer; replace heavy deps (e.g., moment → date-fns).
- Compression (gzip/brotli) and long-term caching with content hashes.

---

### Q33 (Senior). Explain lazy loading and code splitting in React.

**Answer.**

```jsx
const Dashboard = React.lazy(() => import('./Dashboard'));

<Suspense fallback={<Spinner />}>
  <Dashboard />
</Suspense>
```

`React.lazy` + dynamic `import()` splits the component into a separate chunk
loaded on demand; `Suspense` shows a fallback while loading. Combine with
route-based splitting so users download only what the current view needs.

---

### Q34 (Senior). How do you optimize rendering of a large list?

**Answer.** Use **windowing/virtualization** (react-window, TanStack Virtual) to
render only visible rows plus a small buffer. Also: stable keys, memoized rows,
avoid inline object/function props, paginate or infinite-scroll from the server,
and debounce filters. Virtualization turns O(n) DOM nodes into O(viewport).

---

## Accessibility

### Q35 (Junior). What is ARIA and when should you use it?

**Answer.** ARIA (Accessible Rich Internet Applications) attributes
(`role`, `aria-label`, `aria-expanded`, `aria-hidden`) convey semantics to
assistive tech. **First rule of ARIA: don't use ARIA if a native element
works** — a `<button>` beats `<div role="button">`. Use ARIA to fill gaps
(custom widgets, live regions), not to replace semantics.

---

### Q36 (Mid). How do you make a web app keyboard-accessible?

**Answer.** Ensure all interactive elements are focusable and operable via
keyboard: use native controls, logical tab order (avoid positive `tabindex`),
visible focus styles, `Enter`/`Space` activation, `Esc` to close dialogs, and
**focus management** (trap focus in modals, return focus on close). Skip links
help users bypass repetitive nav.

---

### Q37 (Senior). What are common accessibility pitfalls and how do you test for them?

**Answer.** Pitfalls: missing alt text, poor color contrast, non-semantic
clickable `div`s, missing form labels, inaccessible custom widgets, focus
traps/loss, and content conveyed by color alone. Testing: automated tools (axe,
Lighthouse) catch ~30–40%; complement with keyboard-only navigation, screen
reader testing (VoiceOver/NVDA), and contrast checkers. Aim for WCAG 2.1 AA.

---

## State Management

### Q38 (Mid). When do you need a state management library?

**Answer.** Local component state (`useState`) and lifting state up handle most
cases. Reach for a library when many distant components share complex state, you
need predictable updates/time-travel debugging, or you have heavy server-cache
needs. Modern split: **server state** (React Query/SWR — caching, revalidation)
vs. **client/UI state** (Zustand, Redux Toolkit, Jotai). Don't put server data
in Redux by default.

---

### Q39 (Mid). Explain the Redux data flow.

**Answer.** Unidirectional: **UI dispatches an action → reducer (pure function)
computes new state from previous state + action → store updates → subscribed
components re-render.** State is a single immutable tree; reducers must be pure.
Redux Toolkit reduces boilerplate (`createSlice`, Immer for immutable updates,
`createAsyncThunk`) and is the recommended standard.

---

### Q40 (Senior). What's the difference between client state and server state?

**Answer.** **Client state** is owned by the app (UI toggles, form drafts,
theme) — synchronous, fully controlled. **Server state** is a cached copy of
remote data — asynchronous, can be stale, shared, and needs caching,
deduplication, background refetch, and invalidation. Treating them the same
(e.g., manually caching server data in Redux) leads to bugs; use a dedicated
data-fetching library for server state.

---

### Q41 (Senior). What is prop drilling and how does Context solve/aggravate it?

**Answer.** Prop drilling is passing props through many intermediate components
that don't use them. React **Context** provides a value to a subtree without
drilling. Caveat: every consumer re-renders when the context value changes, so
avoid putting frequently-changing or large state in one context — split
contexts by concern or use a state library with selective subscriptions.

---

## Bundling & Tooling

### Q42 (Junior). What does a bundler like Webpack or Vite do?

**Answer.** A bundler resolves the module dependency graph and produces
optimized assets for the browser: it transpiles (Babel/esbuild/swc), bundles
modules, tree-shakes dead code, splits chunks, hashes filenames for caching,
and processes CSS/assets. **Vite** uses native ES modules + esbuild in dev for
near-instant startup and Rollup for production builds; Webpack is the mature,
highly configurable incumbent.

---

### Q43 (Mid). What is tree shaking and what can prevent it?

**Answer.** Tree shaking eliminates unused exports by static analysis of ES
module `import`/`export`. Blockers: CommonJS modules (dynamic requires),
side-effectful modules not marked `"sideEffects": false`, re-exporting entire
namespaces, and code with observable side effects the bundler can't prove are
safe to drop. Prefer named ESM imports from libraries that ship ESM.

---

### Q44 (Mid). What is Hot Module Replacement (HMR)?

**Answer.** HMR swaps updated modules into a running app **without a full page
reload**, preserving application state during development. It dramatically speeds
up the feedback loop for UI work. Frameworks provide HMR boundaries (e.g., React
Fast Refresh) so a changed component updates in place.

---

### Q45 (Senior). How do you optimize caching for static assets?

**Answer.** Use **content-hashed filenames** (`app.a1b2c3.js`) with
`Cache-Control: public, max-age=31536000, immutable` — the hash changes when
content changes, so caches never serve stale files while maximizing reuse. Keep
the HTML entry point short-cached (or no-cache) so new asset references are
picked up. Serve via CDN with compression (brotli/gzip) and HTTP/2+.

---

### Q46 (Senior). Explain the difference between `dependencies` and `devDependencies`, and lockfiles.

**Answer.** `dependencies` are needed at runtime and shipped/installed in
production; `devDependencies` are build/test-only (bundlers, linters, test
runners). A **lockfile** (`package-lock.json`, `yarn.lock`, `pnpm-lock.yaml`)
pins the exact resolved versions of the entire dependency tree for reproducible
installs across machines and CI. Commit it, and use `npm ci` in CI for clean,
lockfile-exact installs.
