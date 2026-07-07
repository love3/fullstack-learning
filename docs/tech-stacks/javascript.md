# JavaScript — Zero to Hero

## What is JavaScript & why it matters

JavaScript (JS) is the **language of the web** — a dynamic, single-threaded, prototype-based language that runs in browsers and (via Node.js) on servers. It's multi-paradigm: functional, object-oriented, and event-driven.

**Where it fits in a fullstack app:** JS is everywhere:
- **Frontend:** DOM manipulation, React/Vue, browser APIs.
- **Backend:** Node.js (Express, NestJS), APIs, tooling.
- **Full stack:** shared code/types between client and server.

Understanding JS deeply (closures, `this`, the event loop, prototypes) is essential because frameworks are just abstractions over these fundamentals — and they're the most common interview topics.

---

## Installation & Quick Start

Browsers already run JS. For server-side/tooling, install **Node.js**.

### macOS

```bash
brew install node          # or: brew install nvm && nvm install --lts
node --version
```

### Linux

```bash
curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/master/install.sh | bash
nvm install --lts
```

Run code:

```bash
node app.js                # run a file
node                       # interactive REPL
```

```js
// app.js
console.log('Hello, JavaScript')
```

---

## Core Concept 1: Variables & Scope

```js
var oldSchool = 1     // function-scoped, hoisted, avoid
let mutable = 2       // block-scoped, reassignable
const fixed = 3       // block-scoped, cannot reassign (but object contents can change)

const obj = { a: 1 }
obj.a = 2             // OK — the binding is const, not the contents
// obj = {}           // ❌ TypeError
```

**Scope types:**
- **Global scope** — accessible everywhere.
- **Function scope** — `var` and function params.
- **Block scope** — `let`/`const` inside `{ }`.

```js
function scopeDemo() {
  if (true) {
    var v = 'function-scoped'   // leaks out of the block
    let l = 'block-scoped'      // confined to the block
  }
  console.log(v)                // 'function-scoped'
  // console.log(l)             // ❌ ReferenceError
}
```

**Rule:** prefer `const` by default, `let` when reassigning, avoid `var`.

---

## Core Concept 2: Hoisting

Declarations are moved ("hoisted") to the top of their scope during compilation.

```js
console.log(x)      // undefined (var declaration hoisted, not its value)
var x = 5

foo()               // ✅ works — function declarations are fully hoisted
function foo() { return 'hi' }

// let/const are hoisted but in the "temporal dead zone" (TDZ)
console.log(y)      // ❌ ReferenceError: Cannot access 'y' before initialization
let y = 10

// Function EXPRESSIONS are not fully hoisted
bar()               // ❌ TypeError: bar is not a function
var bar = function () {}
```

**Summary:** `function` declarations hoist fully; `var` hoists the declaration (value = `undefined`); `let`/`const` hoist but stay in the TDZ until assigned.

---

## Core Concept 3: Closures

A **closure** is a function that "remembers" the variables from the scope where it was created, even after that scope has exited.

```js
function makeCounter() {
  let count = 0                 // private state
  return function () {
    count++                     // closes over `count`
    return count
  }
}

const counter = makeCounter()
console.log(counter())  // 1
console.log(counter())  // 2  ← state persists

const another = makeCounter()
console.log(another())  // 1  ← independent closure
```

**Practical uses:** data privacy (module pattern), function factories, memoization, event handlers, currying.

```js
// Function factory
function multiplier(factor) {
  return (n) => n * factor
}
const double = multiplier(2)
console.log(double(5))  // 10

// Classic loop gotcha (var vs let)
for (var i = 0; i < 3; i++) {
  setTimeout(() => console.log('var', i), 0)   // 3, 3, 3
}
for (let j = 0; j < 3; j++) {
  setTimeout(() => console.log('let', j), 0)   // 0, 1, 2 (block scope per iteration)
}
```

---

## Core Concept 4: `this`

`this` is determined by **how a function is called**, not where it's defined.

```js
// 1. Global / standalone call → global object (or undefined in strict mode)
function show() { console.log(this) }
show()                          // window / undefined (strict)

// 2. Method call → the object before the dot
const obj = {
  name: 'Ada',
  greet() { return `Hi ${this.name}` }
}
obj.greet()                     // this = obj → 'Hi Ada'

// 3. Losing `this` when detached
const g = obj.greet
g()                             // this = undefined → error / 'Hi undefined'

// 4. Explicit binding: call / apply / bind
function intro(greeting) { return `${greeting}, ${this.name}` }
intro.call(obj, 'Hello')        // 'Hello, Ada'
intro.apply(obj, ['Hi'])        // 'Hi, Ada'   (args as array)
const bound = intro.bind(obj)   // returns new function with fixed this
bound('Hey')                    // 'Hey, Ada'

// 5. Arrow functions have NO own `this` — they inherit from enclosing scope
const timer = {
  seconds: 0,
  start() {
    setInterval(() => { this.seconds++ }, 1000)  // arrow keeps `this` = timer
  }
}

// 6. Constructor / new → this = the new instance
function Person(name) { this.name = name }
const p = new Person('Grace')   // this = p
```

**Key rule:** arrow functions capture `this` lexically; regular functions get `this` from the call site.

---

## Core Concept 5: Prototypes & Inheritance

JS objects link to a **prototype** object; property lookups walk the prototype chain.

```js
const animal = {
  eat() { return `${this.name} eats` }
}

const dog = Object.create(animal)   // dog.__proto__ === animal
dog.name = 'Rex'
dog.eat()                           // 'Rex eats' (found on prototype)

// Constructor functions + prototype
function Vehicle(wheels) { this.wheels = wheels }
Vehicle.prototype.describe = function () {
  return `${this.wheels} wheels`
}
const car = new Vehicle(4)
car.describe()                      // '4 wheels'

// ES6 classes are syntactic sugar over prototypes
class Shape {
  constructor(name) { this.name = name }
  describe() { return `Shape: ${this.name}` }
}
class Circle extends Shape {
  constructor(r) { super('circle'); this.r = r }
  area() { return Math.PI * this.r ** 2 }
}
const c = new Circle(2)
c.describe()                        // 'Shape: circle' (inherited)

// Prototype chain: c → Circle.prototype → Shape.prototype → Object.prototype → null
console.log(c instanceof Shape)     // true
```

---

## Core Concept 6: The Event Loop

JS is **single-threaded** but non-blocking, thanks to the event loop, callback queue, and microtask queue.

```
Call Stack ── runs sync code
     │
     ├── Web/Node APIs (timers, fetch) run async work
     │
Microtask Queue (Promises, queueMicrotask) ── drained FIRST, fully
     │
Macrotask/Callback Queue (setTimeout, I/O, events) ── one per loop tick
```

```js
console.log('1 sync')

setTimeout(() => console.log('4 macrotask'), 0)

Promise.resolve().then(() => console.log('3 microtask'))

console.log('2 sync')

// Output: 1 sync → 2 sync → 3 microtask → 4 macrotask
```

**Why:** after the synchronous stack empties, ALL microtasks (Promises) run before the next macrotask (`setTimeout`). This ordering is a favorite interview question.

```js
console.log('A')
setTimeout(() => console.log('B'), 0)
Promise.resolve().then(() => {
  console.log('C')
  Promise.resolve().then(() => console.log('D'))   // queued as microtask too
})
console.log('E')
// A, E, C, D, B
```

---

## Core Concept 7: Promises & async/await

A **Promise** represents a future value: `pending → fulfilled | rejected`.

```js
// Creating a promise
const p = new Promise((resolve, reject) => {
  setTimeout(() => resolve('done'), 100)
})

// Consuming with .then/.catch/.finally
p.then((val) => console.log(val))
 .catch((err) => console.error(err))
 .finally(() => console.log('cleanup'))

// Chaining (each .then returns a new promise)
fetch('/api/user')
  .then((res) => res.json())
  .then((user) => fetch(`/api/orders/${user.id}`))
  .then((res) => res.json())
  .catch((err) => console.error(err))
```

### async/await — syntactic sugar over promises

```js
async function loadUser(id) {
  try {
    const res = await fetch(`/api/users/${id}`)
    if (!res.ok) throw new Error('HTTP ' + res.status)
    const user = await res.json()
    return user
  } catch (err) {
    console.error('Failed:', err)
    throw err
  }
}
```

### Combinators

```js
// Parallel — all must succeed
const [a, b] = await Promise.all([fetch('/a'), fetch('/b')])

// All settle regardless of success/failure
const results = await Promise.allSettled([p1, p2])
// [{status:'fulfilled',value}, {status:'rejected',reason}]

// First to settle
const fastest = await Promise.race([p1, p2])

// First to fulfill (ignores rejections until all fail)
const firstOk = await Promise.any([p1, p2])
```

**Pitfall:** `await` inside a loop runs sequentially. For parallelism, build an array of promises and `await Promise.all(...)`.

```js
// ❌ Sequential (slow)
for (const id of ids) { await fetchUser(id) }
// ✅ Parallel
await Promise.all(ids.map(fetchUser))
```

---

## Core Concept 8: ES Modules

```js
// math.js — named + default exports
export const PI = 3.14159
export function add(a, b) { return a + b }
export default function multiply(a, b) { return a * b }

// app.js — imports
import multiply, { PI, add } from './math.js'
import * as math from './math.js'          // namespace import
import { add as sum } from './math.js'      // rename

// Dynamic import (code splitting, lazy loading)
const mod = await import('./heavy.js')
```

**ESM vs CommonJS (Node):**
- ESM: `import`/`export`, static, browser + modern Node (`"type": "module"`).
- CommonJS: `require()`/`module.exports`, dynamic, legacy Node default.

```js
// CommonJS
const fs = require('fs')
module.exports = { add }
```

---

## Core Concept 9: Destructuring, Spread & Rest

```js
// Array destructuring
const [first, second, ...rest] = [1, 2, 3, 4]   // first=1, second=2, rest=[3,4]
const [a = 10] = []                              // default value → 10
const [x, y] = [y, x]                            // swap

// Object destructuring
const { name, age, email = 'n/a' } = user        // with default
const { name: fullName } = user                   // rename
const { address: { city } } = user                // nested

// Function params
function greet({ name, greeting = 'Hi' }) { return `${greeting}, ${name}` }

// Spread — copy/merge
const arr2 = [...arr1, 5]
const merged = { ...defaults, ...overrides }       // later wins
const clone = { ...original }                       // shallow copy

// Rest params
function sum(...nums) { return nums.reduce((t, n) => t + n, 0) }
```

---

## Core Concept 10: Array & Object Methods

```js
const nums = [1, 2, 3, 4, 5]

nums.map((n) => n * 2)              // [2,4,6,8,10]  — transform
nums.filter((n) => n % 2 === 0)    // [2,4]         — subset
nums.reduce((acc, n) => acc + n, 0)// 15            — fold
nums.find((n) => n > 3)            // 4             — first match
nums.some((n) => n > 4)            // true
nums.every((n) => n > 0)           // true
nums.forEach((n) => console.log(n))// side effects
nums.flatMap((n) => [n, n])        // [1,1,2,2,...]

// Object utilities
Object.keys(obj)                   // ['a','b']
Object.values(obj)                 // [1,2]
Object.entries(obj)                // [['a',1],['b',2]]
Object.fromEntries([['a', 1]])     // { a: 1 }
Object.assign({}, a, b)            // merge (mutates target)
structuredClone(obj)               // deep clone (modern)
```

---

## Core Concept 11: Common Gotchas

```js
// 1. Equality: == coerces, === does not — always use ===
0 == ''          // true  (coercion)
0 === ''         // false
null == undefined// true
NaN === NaN      // false! use Number.isNaN()

// 2. typeof quirks
typeof null      // 'object'  (historic bug)
typeof []        // 'object'  — use Array.isArray()
typeof NaN       // 'number'

// 3. Floating point
0.1 + 0.2 === 0.3          // false (0.30000000000000004)
Math.abs(0.1 + 0.2 - 0.3) < Number.EPSILON  // true

// 4. Reference vs value
const a = [1]; const b = a; b.push(2); // a is also [1,2] (same reference)

// 5. Falsy values: false, 0, '', null, undefined, NaN
if (0) {}        // never runs

// 6. Default param evaluation & mutation of shared objects
function bad(list = []) { list.push(1); return list }  // safe (new array each call)

// 7. Array holes / sort default is lexicographic
[10, 1, 2].sort()               // [1, 10, 2]  ❌
[10, 1, 2].sort((a, b) => a - b)// [1, 2, 10]  ✅
```

---

## Best Practices

- Prefer `const`, then `let`; never `var`.
- Always use `===`/`!==`.
- Use `async/await` with `try/catch` for readable async code.
- Keep functions pure and small; avoid side effects where possible.
- Use array methods (`map`/`filter`/`reduce`) over manual loops for clarity.
- Handle promise rejections; never leave a promise un-caught.
- Use optional chaining `?.` and nullish coalescing `??` for safe access/defaults.
- Modularize with ES modules; avoid globals.

```js
const city = user?.address?.city ?? 'Unknown'   // safe navigation + default
```

## Common Pitfalls

- Losing `this` when passing methods as callbacks (bind or use arrows).
- `var` hoisting/scope leaks and closure-in-loop bugs.
- Assuming `await` in a loop is parallel (it's sequential).
- Mutating shared objects/arrays passed by reference.
- Relying on `==` coercion.
- Forgetting microtasks run before macrotasks.

---

## Cheat Sheet

```text
const/let                block-scoped; prefer const
=== / !==                strict equality (no coercion)
?. / ??                  optional chaining / nullish coalescing
=> functions             lexical `this`, concise
call/apply/bind          control `this`
Promise.all/allSettled/race/any   promise combinators
async/await + try/catch  async control flow
import/export            ES modules
map/filter/reduce/find   array transforms
...spread / ...rest      copy, merge, collect
structuredClone(x)       deep clone
```

Event loop order: sync → all microtasks (Promises) → one macrotask (setTimeout) → repeat.

---

## Interview Questions

**1. What is a closure and why is it useful?**
A closure is a function bundled with references to its lexical scope, so it retains access to outer variables after that scope has returned. It enables private state, function factories, memoization, and callbacks with captured context.

**2. Explain how `this` is determined.**
By the call site: standalone call → global/undefined (strict), method call → the object before the dot, `call/apply/bind` → explicit object, `new` → the new instance. Arrow functions have no own `this` and inherit it lexically.

**3. `==` vs `===`?**
`==` performs type coercion before comparing (e.g., `0 == ''` is true), while `===` compares value and type without coercion. Always prefer `===` to avoid surprising coercions.

**4. Describe the event loop and microtask vs macrotask ordering.**
JS runs synchronous code on a single call stack. Async callbacks queue up: after the stack empties, the loop drains ALL microtasks (Promise callbacks, `queueMicrotask`) before running the next macrotask (`setTimeout`, I/O events).

**5. What's the difference between `let`, `const`, and `var`?**
`var` is function-scoped and hoisted (initialized to `undefined`); `let`/`const` are block-scoped and in a temporal dead zone until assigned. `const` prevents reassignment (though object contents can still change).

**6. What is hoisting?**
Declarations are conceptually moved to the top of their scope. Function declarations hoist fully; `var` hoists as `undefined`; `let`/`const` hoist but remain inaccessible (TDZ) until initialized.

**7. How do prototypes and inheritance work?**
Each object has an internal link to a prototype. Property lookups traverse the prototype chain until found or `null`. `class`/`extends` are syntactic sugar over this prototype mechanism.

**8. Difference between Promise and async/await?**
Both handle async operations. Promises use `.then/.catch` chaining; `async/await` is syntactic sugar that lets you write async code in a synchronous-looking style with `try/catch`, improving readability.

**9. `Promise.all` vs `Promise.allSettled` vs `race` vs `any`?**
`all` resolves when all fulfill (rejects on first rejection); `allSettled` waits for all and reports each status; `race` settles with the first to settle (fulfill or reject); `any` resolves with the first fulfillment, rejecting only if all fail.

**10. Why does `0.1 + 0.2 !== 0.3`?**
IEEE-754 double precision can't represent these decimals exactly, producing tiny rounding errors. Compare with a tolerance (`Number.EPSILON`) or work in integers (cents).

**11. What is the difference between `null` and `undefined`?**
`undefined` means a variable was declared but not assigned (or a missing property/return). `null` is an intentional "no value." `typeof null` is `'object'` (a legacy bug); `typeof undefined` is `'undefined'`.

**12. What are arrow functions' key differences?**
They have no own `this`, `arguments`, or `prototype`, can't be used with `new`, and provide concise syntax. Their lexical `this` makes them ideal for callbacks that shouldn't rebind context.

**13. Explain event delegation.**
Instead of attaching listeners to many child elements, attach one to a common ancestor and use event bubbling; inspect `event.target` to handle the originating element. It improves performance and handles dynamically added elements.

**14. Deep vs shallow copy?**
A shallow copy (`{...obj}`, `Object.assign`) copies top-level properties but shares nested references. A deep copy duplicates all nested levels (`structuredClone(obj)` or `JSON.parse(JSON.stringify)` with caveats).

**15. What is the difference between `map` and `forEach`?**
`map` returns a new array of transformed values (pure, chainable); `forEach` returns `undefined` and is used purely for side effects. Use `map` when you need the result.
