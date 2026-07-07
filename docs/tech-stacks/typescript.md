# TypeScript — Zero to Hero

## What is TypeScript & why use it

TypeScript (TS) is a **typed superset of JavaScript** that compiles to plain JS. Every valid JS program is valid TS; TS adds a **static type system** checked at compile time (types are erased at runtime).

**Why TS:**
- Catch bugs before runtime (typos, wrong shapes, null errors).
- First-class editor experience: autocomplete, refactors, go-to-definition.
- Self-documenting code — types describe intent and contracts.
- Safer refactoring across large codebases.

**Where it fits:** TS is used across the **entire fullstack** — frontend (React/Vue), backend (Node/Express/NestJS), shared types between client and server, build scripts, and infrastructure code.

```
[ React/Vue (TS) ] ⇄ shared types ⇄ [ Node API (TS) ] ⇄ [ DB ]
```

---

## Installation & Quick Start

Requires Node.js 18+.

### macOS / Linux

```bash
npm install -D typescript          # local (recommended)
npm install -g typescript          # global CLI (optional)

npx tsc --version
npx tsc --init                     # generate tsconfig.json
```

Compile & run:

```bash
npx tsc                            # compile per tsconfig
npx tsc app.ts                     # compile a single file → app.js

# Run TS directly without a build step:
npm i -D tsx && npx tsx app.ts     # (or ts-node)
```

Hello world:

```ts
// app.ts
function greet(name: string): string {
  return `Hello, ${name}`
}
console.log(greet('Ada'))
```

---

## Core Concept 1: Basic Types

```ts
let id: number = 42
let name: string = 'Ada'
let active: boolean = true
let nothing: null = null
let undef: undefined = undefined

// Arrays
let nums: number[] = [1, 2, 3]
let strs: Array<string> = ['a', 'b']

// Tuple: fixed-length, typed positions
let pair: [string, number] = ['age', 30]

// Enum
enum Role { Admin, User, Guest }        // 0,1,2
let r: Role = Role.Admin

// any (opt out of checking — avoid), unknown (safe any), never (unreachable)
let loose: any = 5
let safe: unknown = getData()
function fail(msg: string): never { throw new Error(msg) }

// Literal types
let dir: 'left' | 'right' = 'left'

// Type inference — let TS figure it out
let inferred = 'this is a string'       // type: string
```

**`any` vs `unknown`:** `any` disables checks (dangerous). `unknown` forces you to narrow before use (safe).

---

## Core Concept 2: Functions

```ts
// Parameter & return types
function add(a: number, b: number): number { return a + b }

// Optional (?) and default params
function greet(name: string, title?: string): string {
  return title ? `${title} ${name}` : name
}
function pow(base: number, exp = 2): number { return base ** exp }

// Rest params
function sum(...ns: number[]): number { return ns.reduce((a, b) => a + b, 0) }

// Function type expressions
type BinOp = (a: number, b: number) => number
const multiply: BinOp = (a, b) => a * b

// void return
const log = (msg: string): void => console.log(msg)

// Call signatures + overloads
function parse(x: string): number
function parse(x: number): string
function parse(x: string | number): number | string {
  return typeof x === 'string' ? Number(x) : String(x)
}
```

---

## Core Concept 3: Interfaces & Type Aliases

```ts
// Interface — describes object shape (extendable, mergeable)
interface User {
  id: number
  name: string
  email?: string          // optional
  readonly createdAt: Date // cannot reassign
}

interface Admin extends User {   // inheritance
  permissions: string[]
}

// Type alias — can name any type, not just objects
type Point = { x: number; y: number }
type ID = string | number
type Handler = (e: Event) => void

// Index signatures (dynamic keys)
interface Dictionary {
  [key: string]: number
}
const scores: Dictionary = { math: 90, cs: 95 }
```

**Interface vs type:**
- `interface` is best for object shapes and supports declaration merging + `extends`.
- `type` is more flexible (unions, tuples, mapped/conditional types).
- Use `interface` for public object contracts; `type` for unions and complex compositions.

---

## Core Concept 4: Unions & Intersections

```ts
// Union: value can be one of several types
type Status = 'idle' | 'loading' | 'success' | 'error'
let s: Status = 'loading'

type Result = number | string
function format(x: Result) {
  if (typeof x === 'number') return x.toFixed(2)  // narrowed to number
  return x.toUpperCase()                          // narrowed to string
}

// Intersection: combine multiple types (must satisfy all)
type Named = { name: string }
type Aged = { age: number }
type Person = Named & Aged        // { name: string; age: number }

// Discriminated unions — a shared literal "tag" enables safe narrowing
type Shape =
  | { kind: 'circle'; radius: number }
  | { kind: 'rect'; width: number; height: number }

function area(shape: Shape): number {
  switch (shape.kind) {
    case 'circle': return Math.PI * shape.radius ** 2
    case 'rect': return shape.width * shape.height
  }
}
```

---

## Core Concept 5: Narrowing & Type Guards

```ts
// typeof guard
function pad(v: string | number) {
  if (typeof v === 'number') return ' '.repeat(v)
  return v
}

// instanceof
function log(e: Error | string) {
  if (e instanceof Error) console.error(e.message)
  else console.log(e)
}

// in operator
type Fish = { swim: () => void }
type Bird = { fly: () => void }
function move(a: Fish | Bird) {
  if ('swim' in a) a.swim()
  else a.fly()
}

// Custom type guard (predicate)
function isString(x: unknown): x is string {
  return typeof x === 'string'
}

// Truthiness & equality narrowing, non-null assertion
function greet(name?: string) {
  if (!name) return 'nobody'
  return name.toUpperCase()
}
const el = document.getElementById('x')!  // ! asserts non-null (use carefully)
```

---

## Core Concept 6: Generics

Generics create reusable, type-safe components/functions parameterized by type.

```ts
// Generic function
function identity<T>(value: T): T { return value }
const a = identity<string>('hi')     // explicit
const b = identity(42)               // inferred (number)

// Generic with constraints
function longest<T extends { length: number }>(a: T, b: T): T {
  return a.length >= b.length ? a : b
}
longest([1, 2], [1, 2, 3])          // ok — arrays have length

// Generic interfaces & classes
interface ApiResponse<T> {
  data: T
  status: number
}
const res: ApiResponse<User[]> = { data: [], status: 200 }

class Box<T> {
  constructor(public value: T) {}
  get(): T { return this.value }
}

// Multiple type params + defaults
function pair<A, B = A>(a: A, b: B): [A, B] { return [a, b] }

// keyof + generic key access
function getProp<T, K extends keyof T>(obj: T, key: K): T[K] {
  return obj[key]
}
getProp({ name: 'Ada', age: 30 }, 'name')  // type: string
```

---

## Core Concept 7: Utility Types

Built-in transformations over types:

```ts
interface Todo {
  id: number
  title: string
  done: boolean
  notes?: string
}

Partial<Todo>       // all props optional
Required<Todo>      // all props required
Readonly<Todo>      // all props readonly
Pick<Todo, 'id' | 'title'>       // subset of keys
Omit<Todo, 'notes'>              // remove keys
Record<string, Todo>             // { [k: string]: Todo }
Exclude<'a' | 'b' | 'c', 'a'>    // 'b' | 'c'
Extract<'a' | 'b', 'a' | 'z'>    // 'a'
NonNullable<string | null>       // string
ReturnType<() => number>         // number
Parameters<(a: string) => void>  // [string]
Awaited<Promise<number>>         // number

// Example: create-update DTOs
type NewTodo = Omit<Todo, 'id'>
type TodoUpdate = Partial<Omit<Todo, 'id'>>
```

Custom mapped & conditional types:

```ts
// Mapped type
type Optional<T> = { [K in keyof T]?: T[K] }

// Conditional type
type IsArray<T> = T extends any[] ? true : false

// Template literal type
type EventName = `on${Capitalize<'click' | 'hover'>}`  // 'onClick' | 'onHover'
```

---

## Core Concept 8: Classes

```ts
class Animal {
  private energy = 100                // access modifiers
  protected name: string
  readonly species: string

  constructor(name: string, species: string) {
    this.name = name
    this.species = species
  }

  // parameter properties shorthand
  // constructor(private legs: number) {}

  move(distance: number): void {
    this.energy -= distance
  }
}

// Inheritance + abstract
abstract class Shape {
  abstract area(): number
  describe() { return `Area is ${this.area()}` }
}
class Circle extends Shape {
  constructor(private r: number) { super() }
  area() { return Math.PI * this.r ** 2 }
}

// Implementing interfaces
interface Serializable { serialize(): string }
class Config implements Serializable {
  serialize() { return JSON.stringify(this) }
}
```

---

## Core Concept 9: `tsconfig.json`

The compiler configuration. Key options:

```jsonc
{
  "compilerOptions": {
    "target": "ES2022",           // JS version to emit
    "module": "ESNext",           // module system
    "moduleResolution": "bundler",// how imports resolve
    "lib": ["ES2022", "DOM"],     // available APIs
    "outDir": "./dist",           // output folder
    "rootDir": "./src",
    "strict": true,               // enable ALL strict checks (recommended)
    "noImplicitAny": true,
    "strictNullChecks": true,     // null/undefined must be handled
    "esModuleInterop": true,      // clean CommonJS/ESM interop
    "skipLibCheck": true,         // faster builds
    "forceConsistentCasingInFileNames": true,
    "resolveJsonModule": true,
    "declaration": true,          // emit .d.ts type files
    "sourceMap": true,
    "noUnusedLocals": true,
    "noUncheckedIndexedAccess": true // arr[i] is T | undefined
  },
  "include": ["src/**/*"],
  "exclude": ["node_modules", "dist"]
}
```

**Always enable `strict: true`** — it turns on `strictNullChecks`, `noImplicitAny`, and more, catching the majority of type bugs.

---

## Core Concept 10: TypeScript with React

```tsx
import { useState, useRef, ReactNode, FormEvent } from 'react'

// Props typing
type CardProps = {
  title: string
  count?: number
  children: ReactNode
  onSave: (id: number) => void
}

function Card({ title, count = 0, children, onSave }: CardProps) {
  // Typed state
  const [open, setOpen] = useState<boolean>(false)
  const [user, setUser] = useState<User | null>(null)

  // Typed refs
  const inputRef = useRef<HTMLInputElement>(null)

  // Typed events
  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    onSave(count)
  }

  return (
    <form onSubmit={handleSubmit}>
      <h2>{title}</h2>
      {children}
      <input ref={inputRef} />
    </form>
  )
}

// Generic component
function List<T>({ items, render }: {
  items: T[]
  render: (item: T) => ReactNode
}) {
  return <ul>{items.map((it, i) => <li key={i}>{render(it)}</li>)}</ul>
}
```

---

## Core Concept 11: TypeScript with Node

```ts
// Express with types: npm i express && npm i -D @types/express
import express, { Request, Response, NextFunction } from 'express'

const app = express()
app.use(express.json())

interface CreateUserBody { name: string; email: string }

app.post('/users', (req: Request<{}, {}, CreateUserBody>, res: Response) => {
  const { name, email } = req.body   // typed body
  res.status(201).json({ id: 1, name, email })
})

// Typed error middleware
app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
  res.status(500).json({ error: err.message })
})

app.listen(3000)
```

Async & typed environment:

```ts
async function loadConfig(): Promise<{ port: number }> {
  const port = Number(process.env.PORT ?? 3000)
  return { port }
}
```

**Node tips:** install `@types/node`, set `"types": ["node"]`, and use `moduleResolution: "node16"` or `"bundler"` depending on your setup.

---

## Best Practices

- Enable `strict` mode from day one.
- Prefer type inference; annotate function boundaries (params/returns) explicitly.
- Avoid `any`; use `unknown` + narrowing when a type is truly dynamic.
- Model domain state with discriminated unions instead of booleans-galore.
- Share types between frontend and backend via a common package/folder.
- Use utility types (`Partial`, `Pick`, `Omit`) to derive DTOs instead of duplicating.
- Prefer `readonly` and immutable data where possible.
- Keep generics constrained (`extends`) so errors are meaningful.

## Common Pitfalls

- Overusing `any`, which silently disables checks.
- Confusing runtime and compile time — types are erased; don't rely on them at runtime.
- Type assertions (`as`) to silence errors instead of fixing them.
- Forgetting `strictNullChecks` → runtime null crashes.
- Enum quirks — prefer union literals for simple cases.
- Assuming `arr[i]` is always defined (enable `noUncheckedIndexedAccess`).

---

## Cheat Sheet

```text
string | number      union
A & B                intersection
T extends U ? X : Y  conditional type
keyof T              union of keys
T[K]                 indexed access
typeof x             type of a value/variable
as const             literal, readonly inference
value as Type        assertion (escape hatch)
x!                   non-null assertion
Partial/Required/Readonly/Pick/Omit/Record  utility types
ReturnType/Parameters/Awaited/NonNullable    utility types
```

Guards: `typeof`, `instanceof`, `in`, custom `x is T` predicates.

---

## Interview Questions

**1. What problems does TypeScript solve over JavaScript?**
Static typing catches type errors, typos, and null issues at compile time, improves editor tooling (autocomplete, refactoring), and documents contracts — greatly improving maintainability of large codebases.

**2. `interface` vs `type` — when to use each?**
Both describe shapes. `interface` supports declaration merging and `extends`, ideal for public object contracts. `type` handles unions, tuples, mapped and conditional types. Use interface for objects, type for everything else.

**3. `any` vs `unknown`?**
`any` disables type checking entirely (unsafe). `unknown` is the type-safe counterpart: you must narrow it (via guards) before using it, preserving safety.

**4. What are generics and why use them?**
Generics parameterize types, enabling reusable, type-safe abstractions (functions, classes, interfaces) that work over many types while preserving the relationship between inputs and outputs.

**5. Explain discriminated unions.**
A union of object types sharing a common literal "tag" property. Switching on the tag lets TS narrow to the exact variant, enabling exhaustive, type-safe handling — great for state machines and events.

**6. What is type narrowing?**
The process by which TS refines a broad type to a more specific one within a code branch using guards like `typeof`, `instanceof`, `in`, truthiness checks, equality, and custom predicates.

**7. What does `strictNullChecks` do?**
It makes `null` and `undefined` distinct types that aren't assignable to others unless explicitly allowed, forcing you to handle absent values and preventing "cannot read property of undefined" crashes.

**8. Name several utility types and their use.**
`Partial<T>` (all optional), `Required<T>`, `Readonly<T>`, `Pick<T,K>`, `Omit<T,K>`, `Record<K,V>`, `ReturnType<F>`, `Parameters<F>`, `Awaited<P>`, `NonNullable<T>` — used to derive DTOs and transform types without duplication.

**9. Are types available at runtime?**
No. TypeScript types are erased during compilation. For runtime validation you need libraries like Zod/io-ts or manual checks; types only guarantee compile-time correctness.

**10. What is `keyof` and indexed access `T[K]`?**
`keyof T` produces a union of a type's keys. `T[K]` looks up the type of a property. Combined with generics constrained by `K extends keyof T`, they enable type-safe property accessors.

**11. What are mapped types?**
Types that transform each property of another type, e.g. `{ [K in keyof T]?: T[K] }`. They power utility types like `Partial` and `Readonly` and let you build custom transformations.

**12. What is the difference between `unknown` and `never`?**
`unknown` is the top type (any value, must narrow). `never` is the bottom type (no value) — used for functions that never return (throw/infinite loop) and for exhaustiveness checks.

**13. How do you type a React component's props and events?**
Define a `type`/`interface` for props (including `children: ReactNode`), pass it to the function signature, and use React's event types like `React.FormEvent<HTMLFormElement>` or `ChangeEvent<HTMLInputElement>` for handlers.

**14. What is declaration merging?**
Multiple `interface` declarations with the same name are merged into one. Useful for augmenting third-party types (e.g., extending Express `Request`) or module augmentation.

**15. What does `as const` do?**
It makes a value deeply `readonly` and infers the most specific literal types (e.g., `'GET'` instead of `string`), useful for constant config objects and deriving union types from arrays.
