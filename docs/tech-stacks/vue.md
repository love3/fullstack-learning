# Vue 3 — Zero to Hero

## What is Vue & why use it

Vue is a **progressive JavaScript framework** for building user interfaces. "Progressive" means you can adopt it incrementally — sprinkle it on an existing page, or use it to build a full single-page application (SPA).

**Why teams choose Vue:**
- Gentle learning curve with excellent docs.
- **Reactivity system** that "just works" — mutate state, the DOM updates.
- Single File Components (`.vue`) keep template, logic, and styles co-located.
- First-party libraries: **Pinia** (state), **Vue Router** (routing), **Vite** (build).
- Small runtime, great performance.

**Where it fits in a fullstack app:** Vue is the **frontend/client** layer. It renders UI, manages client state, and talks to your backend (REST/GraphQL) over HTTP. It pairs with any backend (Node, Python, Go, Java).

```
[ Browser: Vue SPA ] ⇄ HTTP/JSON ⇄ [ API server ] ⇄ [ Database ]
```

**When to use Vue vs alternatives:**
- Choose Vue for fast onboarding, clean SFC model, and cohesive official tooling.
- Choose React for the largest ecosystem/job market.
- Choose Svelte for the smallest bundles and compiler-first approach.

---

## Installation & Quick Start

Vue 3 uses **Vite** for scaffolding. You need Node.js 18+.

### macOS

```bash
# Install Node via Homebrew (or use nvm)
brew install node
# or with nvm
brew install nvm && nvm install --lts
```

### Linux

```bash
# Debian/Ubuntu via nvm (recommended)
curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/master/install.sh | bash
nvm install --lts
```

### Create a project

```bash
npm create vue@latest my-app
# Answer the prompts (TypeScript? Router? Pinia? Vitest? ESLint?)
cd my-app
npm install
npm run dev      # start dev server (Vite)
npm run build    # production build
npm run preview  # preview the build
```

A minimal `main.ts` bootstrap:

```ts
import { createApp } from 'vue'
import App from './App.vue'
import './style.css'

createApp(App).mount('#app')
```

---

## Core Concept 1: The Template & Interpolation

A Single File Component (SFC):

```vue
<script setup>
import { ref } from 'vue'
const name = ref('World')
</script>

<template>
  <h1>Hello, {{ name }}!</h1>
  <input v-model="name" />
</template>

<style scoped>
h1 { color: teal; }
</style>
```

- `{{ }}` is **text interpolation**.
- `v-model` is **two-way binding**.
- `scoped` styles apply only to this component.

---

## Core Concept 2: Reactivity

Vue tracks dependencies and re-renders when reactive data changes.

### `ref` — reactive references (primitives & objects)

```vue
<script setup>
import { ref } from 'vue'

const count = ref(0)          // wrap value in a ref
console.log(count.value)      // access via .value in JS
count.value++                 // mutate via .value

function increment() {
  count.value++
}
</script>

<template>
  <!-- No .value needed in template — auto-unwrapped -->
  <button @click="increment">Count is {{ count }}</button>
</template>
```

### `reactive` — reactive objects

```js
import { reactive } from 'vue'

const state = reactive({ count: 0, user: { name: 'Ada' } })
state.count++          // no .value; direct property access
state.user.name = 'Grace'
```

**`ref` vs `reactive`:**
- `ref` works for any value (primitive or object), accessed with `.value`.
- `reactive` only works for objects and can't be destructured without losing reactivity.
- **Recommendation:** default to `ref` for consistency.

### `computed` — derived state (cached)

```js
import { ref, computed } from 'vue'

const first = ref('Ada')
const last = ref('Lovelace')
const full = computed(() => `${first.value} ${last.value}`)
// Recomputes only when first or last changes.
```

Writable computed:

```js
const fullName = computed({
  get: () => `${first.value} ${last.value}`,
  set: (val) => { [first.value, last.value] = val.split(' ') }
})
```

### `watch` and `watchEffect`

```js
import { ref, watch, watchEffect } from 'vue'

const query = ref('')

// watch: explicit source(s), gives old & new values
watch(query, (newVal, oldVal) => {
  console.log(`changed from ${oldVal} to ${newVal}`)
})

// watch multiple sources
watch([first, last], ([f, l]) => console.log(f, l))

// deep + immediate options
watch(state, () => {}, { deep: true, immediate: true })

// watchEffect: auto-tracks any reactive value used inside
watchEffect(() => {
  console.log('query is', query.value)   // runs immediately + on change
})
```

**Pitfall:** `watch(source)` on a `reactive` object is deep by default; watching a single `ref` is shallow.

---

## Core Concept 3: Components, Props & Emits

### Defining props (script setup)

```vue
<!-- Child.vue -->
<script setup>
const props = defineProps({
  title: { type: String, required: true },
  count: { type: Number, default: 0 }
})

// Emit events up to the parent
const emit = defineEmits(['increment', 'update'])

function onClick() {
  emit('increment', props.count + 1)
}
</script>

<template>
  <div>
    <h2>{{ title }}: {{ count }}</h2>
    <button @click="onClick">+1</button>
  </div>
</template>
```

TypeScript version with type-based declaration:

```vue
<script setup lang="ts">
const props = defineProps<{ title: string; count?: number }>()
const emit = defineEmits<{
  increment: [value: number]
  update: [payload: { id: number }]
}>()
</script>
```

### Using the component

```vue
<script setup>
import Child from './Child.vue'
import { ref } from 'vue'
const total = ref(0)
</script>

<template>
  <Child title="Counter" :count="total" @increment="total = $event" />
</template>
```

### `v-model` on components

```vue
<!-- Parent -->
<CustomInput v-model="text" />

<!-- CustomInput.vue -->
<script setup>
defineProps(['modelValue'])
defineEmits(['update:modelValue'])
</script>
<template>
  <input :value="modelValue"
         @input="$emit('update:modelValue', $event.target.value)" />
</template>
```

Vue 3.4+ shorthand with `defineModel`:

```vue
<script setup>
const model = defineModel()   // two-way bound automatically
</script>
<template>
  <input v-model="model" />
</template>
```

---

## Core Concept 4: Slots

Slots let a parent inject content into a child's template.

```vue
<!-- Card.vue -->
<template>
  <div class="card">
    <header><slot name="header">Default title</slot></header>
    <div class="body"><slot /></div>     <!-- default slot -->
    <footer><slot name="footer" /></footer>
  </div>
</template>
```

```vue
<!-- Usage -->
<Card>
  <template #header><h3>Report</h3></template>
  <p>Main content goes in the default slot.</p>
  <template #footer><small>© 2024</small></template>
</Card>
```

**Scoped slots** — child passes data back to the parent template:

```vue
<!-- List.vue -->
<template>
  <li v-for="item in items" :key="item.id">
    <slot :item="item" :index="item.id" />
  </li>
</template>

<!-- Usage -->
<List :items="users">
  <template #default="{ item }">{{ item.name }}</template>
</List>
```

---

## Core Concept 5: Directives

Built-in directives:

```vue
<template>
  <!-- Conditional rendering -->
  <p v-if="ok">Shown when true</p>
  <p v-else-if="loading">Loading…</p>
  <p v-else>Fallback</p>

  <!-- v-show toggles CSS display (element stays in DOM) -->
  <p v-show="visible">Toggled with display</p>

  <!-- Lists -->
  <li v-for="(item, i) in items" :key="item.id">{{ i }} — {{ item.name }}</li>

  <!-- Attribute binding (v-bind shorthand :) -->
  <img :src="url" :alt="caption" />

  <!-- Event handling (v-on shorthand @) with modifiers -->
  <form @submit.prevent="onSubmit">
    <input @keyup.enter="search" />
  </form>

  <!-- Class & style bindings -->
  <div :class="{ active: isActive, 'text-red': hasError }"></div>
  <div :style="{ color: color, fontSize: size + 'px' }"></div>

  <!-- Raw HTML (careful: XSS) -->
  <div v-html="trustedHtml"></div>
</template>
```

**`v-if` vs `v-show`:** `v-if` truly adds/removes nodes (better for rarely-shown). `v-show` just toggles `display` (better for frequent toggles).

### Custom directive

```js
const vFocus = {
  mounted: (el) => el.focus()
}
// <input v-focus />
```

---

## Core Concept 6: Lifecycle Hooks

In `<script setup>`, import hooks:

```vue
<script setup>
import {
  onMounted, onUpdated, onUnmounted,
  onBeforeMount, onBeforeUnmount
} from 'vue'

onBeforeMount(() => console.log('before DOM insert'))
onMounted(() => console.log('component is in the DOM — fetch data here'))
onUpdated(() => console.log('reactive data changed & DOM re-rendered'))
onBeforeUnmount(() => console.log('cleanup timers/subscriptions here'))
onUnmounted(() => console.log('component removed'))
</script>
```

Typical data fetch:

```vue
<script setup>
import { ref, onMounted } from 'vue'
const users = ref([])
const error = ref(null)

onMounted(async () => {
  try {
    const res = await fetch('/api/users')
    users.value = await res.json()
  } catch (e) { error.value = e }
})
</script>
```

---

## Core Concept 7: Composables (reusable logic)

Composables are functions that use Vue's reactivity — the Composition API's answer to mixins/hooks.

```js
// composables/useMouse.js
import { ref, onMounted, onUnmounted } from 'vue'

export function useMouse() {
  const x = ref(0)
  const y = ref(0)
  const update = (e) => { x.value = e.pageX; y.value = e.pageY }

  onMounted(() => window.addEventListener('mousemove', update))
  onUnmounted(() => window.removeEventListener('mousemove', update))

  return { x, y }
}
```

```vue
<script setup>
import { useMouse } from './composables/useMouse'
const { x, y } = useMouse()
</script>
<template>Mouse at {{ x }}, {{ y }}</template>
```

A fetch composable:

```js
import { ref } from 'vue'
export function useFetch(url) {
  const data = ref(null), error = ref(null), loading = ref(true)
  fetch(url)
    .then(r => r.json())
    .then(d => (data.value = d))
    .catch(e => (error.value = e))
    .finally(() => (loading.value = false))
  return { data, error, loading }
}
```

---

## Core Concept 8: State Management with Pinia

Pinia is the official store. Install: `npm i pinia`.

```ts
// main.ts
import { createPinia } from 'pinia'
createApp(App).use(createPinia()).mount('#app')
```

### Defining a store (setup syntax)

```ts
// stores/counter.ts
import { defineStore } from 'pinia'
import { ref, computed } from 'vue'

export const useCounterStore = defineStore('counter', () => {
  const count = ref(0)                       // state
  const double = computed(() => count.value * 2)  // getter
  function increment() { count.value++ }      // action
  async function fetchInitial() {
    count.value = await (await fetch('/api/count')).json()
  }
  return { count, double, increment, fetchInitial }
})
```

### Option-store syntax (alternative)

```ts
export const useUserStore = defineStore('user', {
  state: () => ({ name: '', loggedIn: false }),
  getters: { greeting: (s) => `Hi ${s.name}` },
  actions: {
    login(name) { this.name = name; this.loggedIn = true }
  }
})
```

### Using a store

```vue
<script setup>
import { storeToRefs } from 'pinia'
import { useCounterStore } from '@/stores/counter'

const store = useCounterStore()
// Destructure state/getters WITH storeToRefs to keep reactivity:
const { count, double } = storeToRefs(store)
// Actions can be destructured directly:
const { increment } = store
</script>

<template>
  <button @click="increment">{{ count }} ({{ double }})</button>
</template>
```

**Pitfall:** destructuring `const { count } = store` loses reactivity — always use `storeToRefs` for state/getters.

---

## Core Concept 9: Vue Router

Install: `npm i vue-router`.

```ts
// router/index.ts
import { createRouter, createWebHistory } from 'vue-router'
import Home from '@/views/Home.vue'

const routes = [
  { path: '/', name: 'home', component: Home },
  // lazy-loaded route (code splitting)
  { path: '/about', component: () => import('@/views/About.vue') },
  { path: '/users/:id', name: 'user', component: () => import('@/views/User.vue') },
  { path: '/:pathMatch(.*)*', component: () => import('@/views/NotFound.vue') }
]

export const router = createRouter({
  history: createWebHistory(),
  routes
})
```

```ts
// main.ts
app.use(router)
```

```vue
<!-- App.vue -->
<template>
  <nav>
    <RouterLink to="/">Home</RouterLink>
    <RouterLink :to="{ name: 'user', params: { id: 42 } }">User 42</RouterLink>
  </nav>
  <RouterView />  <!-- matched component renders here -->
</template>
```

Access route/router in components:

```vue
<script setup>
import { useRoute, useRouter } from 'vue-router'
const route = useRoute()      // reactive: route.params.id, route.query
const router = useRouter()    // navigation: router.push('/about')
</script>
```

Navigation guards (e.g., auth):

```ts
router.beforeEach((to, from) => {
  if (to.meta.requiresAuth && !isLoggedIn()) return '/login'
})
```

---

## Core Concept 10: Vite (build tool)

Vite is Vue's default dev/build tool: instant server start via native ESM and fast HMR.

`vite.config.ts`:

```ts
import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import path from 'node:path'

export default defineConfig({
  plugins: [vue()],
  resolve: { alias: { '@': path.resolve(__dirname, './src') } },
  server: {
    port: 5173,
    proxy: { '/api': 'http://localhost:8000' }  // avoid CORS in dev
  }
})
```

Environment variables (prefix `VITE_`):

```bash
# .env
VITE_API_URL=https://api.example.com
```

```js
console.log(import.meta.env.VITE_API_URL)
```

---

## Core Concept 11: Testing

Use **Vitest** (unit) + **Vue Test Utils** (component) and **Playwright/Cypress** (e2e).

```bash
npm i -D vitest @vue/test-utils jsdom
```

`vite.config.ts` test block:

```ts
export default defineConfig({
  plugins: [vue()],
  test: { environment: 'jsdom', globals: true }
})
```

Component test:

```ts
// Counter.spec.ts
import { mount } from '@vue/test-utils'
import { describe, it, expect } from 'vitest'
import Counter from '@/components/Counter.vue'

describe('Counter', () => {
  it('increments on click', async () => {
    const wrapper = mount(Counter, { props: { start: 0 } })
    expect(wrapper.text()).toContain('0')
    await wrapper.find('button').trigger('click')
    expect(wrapper.text()).toContain('1')
  })

  it('emits an event', async () => {
    const wrapper = mount(Counter)
    await wrapper.find('button').trigger('click')
    expect(wrapper.emitted('increment')).toBeTruthy()
  })
})
```

Testing a Pinia store:

```ts
import { setActivePinia, createPinia } from 'pinia'
import { beforeEach, it, expect } from 'vitest'
import { useCounterStore } from '@/stores/counter'

beforeEach(() => setActivePinia(createPinia()))

it('increments', () => {
  const store = useCounterStore()
  store.increment()
  expect(store.count).toBe(1)
})
```

---

## Advanced: Provide/Inject, Teleport, Suspense, KeepAlive

```vue
<!-- Ancestor provides -->
<script setup>
import { provide, ref } from 'vue'
const theme = ref('dark')
provide('theme', theme)
</script>

<!-- Any descendant injects -->
<script setup>
import { inject } from 'vue'
const theme = inject('theme', 'light')  // second arg = default
</script>
```

```vue
<!-- Teleport: render to another DOM node (modals) -->
<Teleport to="body">
  <div class="modal">I'm rendered at document.body</div>
</Teleport>

<!-- Suspense: await async setup / async components -->
<Suspense>
  <template #default><AsyncComp /></template>
  <template #fallback><p>Loading…</p></template>
</Suspense>

<!-- KeepAlive: cache toggled components -->
<KeepAlive>
  <component :is="currentTab" />
</KeepAlive>
```

---

## Best Practices

- Prefer `<script setup>` + Composition API for new code.
- Default to `ref`; use `reactive` sparingly.
- Always provide a stable `:key` in `v-for` (not the array index for dynamic lists).
- Extract shared logic into **composables** (`useX`).
- Use `storeToRefs` when destructuring Pinia state.
- Keep components small and single-purpose; lift shared state to Pinia.
- Type props/emits with TypeScript for safety.
- Lazy-load routes and heavy components for smaller initial bundles.
- Use `scoped` styles or CSS Modules to avoid style leakage.

## Common Pitfalls

- Forgetting `.value` on refs **in JS** (not needed in templates).
- Destructuring `reactive` objects → reactivity lost (use `toRefs`).
- Mutating props directly (props are read-only — emit instead).
- Using array index as `:key` when list reorders.
- Overusing `watch` where `computed` is cleaner.
- Not cleaning up listeners/timers in `onUnmounted`.

---

## Cheat Sheet

```text
ref(v)                 -> reactive value, access .value in JS
reactive(obj)          -> reactive object
computed(() => …)      -> cached derived value
watch(src, cb)         -> react to specific source changes
watchEffect(cb)        -> auto-track + run
defineProps<T>()       -> declare props (script setup)
defineEmits<T>()       -> declare emits
defineModel()          -> two-way v-model (3.4+)
provide/inject         -> pass data down the tree
onMounted / onUnmounted-> lifecycle hooks
v-if / v-show          -> conditional render / toggle display
v-for + :key           -> list rendering
v-model                -> two-way binding
:attr  @event          -> bind / listen shorthands
```

Directive modifiers: `@submit.prevent`, `@click.stop`, `@keyup.enter`, `.self`, `.once`, `.lazy` (v-model).

---

## Interview Questions

**1. What is the difference between `ref` and `reactive`?**
`ref` wraps any value (primitive or object) and is accessed via `.value` in JS (auto-unwrapped in templates). `reactive` only works on objects and gives direct property access but breaks if destructured. Default to `ref`.

**2. How does Vue's reactivity system work in Vue 3?**
Vue 3 uses ES6 `Proxy` to intercept get/set operations. On read, it tracks the current effect as a dependency; on write, it triggers those effects to re-run (re-render or recompute). This replaced Vue 2's `Object.defineProperty` approach, enabling detection of property add/delete and array index changes.

**3. `computed` vs `watch` vs `watchEffect`?**
`computed` returns a cached derived value and is ideal for transforming state. `watch` runs a side effect when specific sources change and gives old/new values. `watchEffect` runs immediately and auto-tracks any reactive dependency used inside.

**4. How do you pass data from child to parent?**
The child calls `emit('eventName', payload)` (declared via `defineEmits`), and the parent listens with `@event-name="handler"`. Props flow down, events flow up (one-way data flow).

**5. What are slots and scoped slots?**
Slots are placeholders where a parent injects template content into a child. Named slots target specific spots; scoped slots let the child expose data back to the parent's slot template via slot props.

**6. `v-if` vs `v-show`?**
`v-if` conditionally creates/destroys DOM elements (lazy, higher toggle cost). `v-show` always renders but toggles CSS `display` (cheaper toggling). Use `v-show` for frequently toggled UI.

**7. Why must `v-for` have a `:key`?**
Keys give Vue a stable identity per node so it can efficiently reuse and reorder DOM elements. Without stable keys (e.g., using array index), Vue may reuse the wrong element, causing state/animation bugs.

**8. What is a composable?**
A function that leverages Composition API reactivity to encapsulate and reuse stateful logic (e.g., `useMouse`, `useFetch`). It's Vue's replacement for mixins, avoiding naming collisions and offering explicit imports.

**9. Why use Pinia over a global object?**
Pinia gives structured, typed, devtools-integrated, reactive stores with actions/getters, SSR support, and hot module replacement — far safer and more maintainable than an ad-hoc shared object.

**10. What does `storeToRefs` do?**
It converts a Pinia store's state and getters into refs so you can destructure them without losing reactivity. Actions don't need it.

**11. How does `v-model` work on a component?**
It's sugar for `:modelValue` prop + `@update:modelValue` event. In Vue 3.4+, `defineModel()` handles both automatically.

**12. What is `provide`/`inject` for?**
Dependency injection across the component tree without prop-drilling. An ancestor `provide`s a value; any descendant `inject`s it. Great for themes, i18n, or app-wide config.

**13. Why is Vite fast?**
In dev it serves source over native ES modules (no bundling) with esbuild-powered transforms and fine-grained HMR. For production it bundles with Rollup. This yields near-instant server start and updates.

**14. How do you optimize a Vue app's performance?**
Lazy-load routes/components, use `computed` for caching, provide stable keys, use `v-once`/`v-memo` for static content, virtualize long lists, and avoid unnecessary deep watchers.

**15. What lifecycle hook is best for fetching data?**
`onMounted` — the component is in the DOM and it's safe to run async fetches and DOM measurements. For SSR-friendly fetching, use framework data-loading hooks (e.g., Nuxt's `useAsyncData`).
