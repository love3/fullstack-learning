# Design Patterns & SOLID

> Reusable solutions to common design problems (Gang of Four essentials) plus
> the SOLID principles that guide good object-oriented design. Examples in
> Python and TypeScript.

---

## Table of contents
1. [Why patterns](#1-why-patterns)
2. [SOLID principles](#2-solid-principles)
3. [Creational: Singleton](#3-singleton-creational)
4. [Creational: Factory](#4-factory-creational)
5. [Behavioral: Strategy](#5-strategy-behavioral)
6. [Behavioral: Observer](#6-observer-behavioral)
7. [Structural: Adapter](#7-adapter-structural)
8. [Structural: Decorator](#8-decorator-structural)
9. [Repository](#9-repository)
10. [Dependency Injection](#10-dependency-injection)
11. [Pattern selection & anti-patterns](#11-pattern-selection--anti-patterns)
12. [Interview questions](#12-interview-questions)

---

## 1. Why patterns

Patterns give a **shared vocabulary** and battle-tested structures. The GoF
groups them into three families:

```
Creational   → how objects are made      (Singleton, Factory, Builder, Prototype)
Structural   → how objects compose        (Adapter, Decorator, Facade, Proxy, Composite)
Behavioral   → how objects interact        (Strategy, Observer, Command, State, Iterator)
```

> Use patterns to *communicate intent* and solve real problems — not to show
> off. Over-applying patterns creates needless complexity.

---

## 2. SOLID principles

```mermaid
flowchart TD
    S[S: Single Responsibility] 
    O[O: Open/Closed]
    L[L: Liskov Substitution]
    I[I: Interface Segregation]
    D[D: Dependency Inversion]
```

| Letter | Principle | One-liner |
|--------|-----------|-----------|
| **S** | Single Responsibility | a class should have one reason to change |
| **O** | Open/Closed | open for extension, closed for modification |
| **L** | Liskov Substitution | subtypes must be usable as their base type |
| **I** | Interface Segregation | prefer many small interfaces over one fat one |
| **D** | Dependency Inversion | depend on abstractions, not concretions |

```python
# Dependency Inversion: high-level TaskService depends on an abstraction,
# not a concrete DB class.
from typing import Protocol

class TaskRepository(Protocol):          # abstraction
    def save(self, task) -> None: ...

class TaskService:                       # high-level policy
    def __init__(self, repo: TaskRepository):   # depends on interface
        self._repo = repo
    def create(self, task): self._repo.save(task)

class PostgresTaskRepo:                  # low-level detail, swappable
    def save(self, task): ...            # implements the interface implicitly
```

```python
# Open/Closed via polymorphism: add new shapes without editing area()
class Shape(Protocol):
    def area(self) -> float: ...
class Circle:  # add new shapes without modifying existing code
    def __init__(self, r): self.r = r
    def area(self): return 3.14159 * self.r ** 2
def total_area(shapes: list[Shape]) -> float:
    return sum(s.area() for s in shapes)
```

Related: **DRY** (Don't Repeat Yourself), **KISS** (Keep It Simple), **YAGNI**
(You Aren't Gonna Need It), **composition over inheritance**, **law of Demeter**.

---

## 3. Singleton (creational)

Ensure a class has **one instance** with a global access point (config,
connection pool, logger).

```mermaid
flowchart LR
    C1[Caller] --> S[(Single instance)]
    C2[Caller] --> S
    C3[Caller] --> S
```

```python
class Config:
    _instance = None
    def __new__(cls):
        if cls._instance is None:
            cls._instance = super().__new__(cls)
        return cls._instance
```

```ts
class Logger {
  private static instance: Logger;
  private constructor() {}
  static getInstance(): Logger {
    return (Logger.instance ??= new Logger());
  }
}
```

**Caveats:** singletons are global mutable state → they hinder testing and hide
dependencies. Prefer **DI with a single registered instance** (container-managed
lifetime) over a hard-coded singleton. Beware thread-safety.

---

## 4. Factory (creational)

Encapsulate object creation so callers depend on an interface, not concrete
classes. (**Factory Method** = subclass decides; **Abstract Factory** = families
of related objects.)

```mermaid
flowchart LR
    Client --> F[Factory]
    F -->|creates| A[ProductA]
    F -->|creates| B[ProductB]
```

```python
def make_notifier(kind: str) -> Notifier:
    match kind:
        case "email": return EmailNotifier()
        case "sms":   return SmsNotifier()
        case _:       raise ValueError(kind)

notifier = make_notifier(config.channel)   # caller unaware of concrete class
notifier.send("hello")
```

```ts
interface PaymentGateway { charge(cents: number): Promise<void>; }
function createGateway(provider: 'stripe' | 'paypal'): PaymentGateway {
  return provider === 'stripe' ? new StripeGateway() : new PayPalGateway();
}
```

**Why:** centralizes construction logic, decouples callers from concrete types,
eases adding new variants (supports Open/Closed).

---

## 5. Strategy (behavioral)

Define a family of interchangeable algorithms; select one at runtime. Replaces
sprawling `if/else`/`switch` on behavior.

```mermaid
flowchart LR
    Ctx[Context] --> S{Strategy interface}
    S --> A[Strategy A]
    S --> B[Strategy B]
```

```python
from typing import Protocol

class ShippingStrategy(Protocol):
    def cost(self, weight: float) -> float: ...

class Standard:  # each algorithm is a strategy
    def cost(self, w): return w * 1.0
class Express:
    def cost(self, w): return w * 2.5

class Order:
    def __init__(self, strategy: ShippingStrategy):
        self._strategy = strategy
    def shipping(self, weight): return self._strategy.cost(weight)

Order(Express()).shipping(3)     # swap behavior without changing Order
```

**Why:** open/closed (add strategies without touching the context), testable in
isolation. In JS, a strategy is often just a function.

---

## 6. Observer (behavioral)

A subject notifies many observers when its state changes (pub/sub, event
listeners, reactive UIs).

```mermaid
flowchart TD
    Subject -->|notify| O1[Observer 1]
    Subject -->|notify| O2[Observer 2]
    Subject -->|notify| O3[Observer 3]
```

```python
class Subject:
    def __init__(self): self._observers = []
    def subscribe(self, fn): self._observers.append(fn)
    def notify(self, event):
        for fn in self._observers: fn(event)

tasks = Subject()
tasks.subscribe(lambda e: print("email:", e))
tasks.subscribe(lambda e: print("audit log:", e))
tasks.notify("TaskCreated")     # both observers react
```

```ts
type Listener<T> = (data: T) => void;
class EventEmitter<T> {
  private listeners: Listener<T>[] = [];
  on(fn: Listener<T>) { this.listeners.push(fn); }
  emit(data: T) { this.listeners.forEach(fn => fn(data)); }
}
```

**Why:** loose coupling between the source of an event and its handlers.
Foundation of event-driven systems, DOM events, and reactive state.

---

## 7. Adapter (structural)

Convert one interface into another so incompatible classes can work together
(wrap a third-party/legacy API to match your expected interface).

```mermaid
flowchart LR
    Client -->|expects TargetIface| Adapter
    Adapter -->|translates to| Adaptee[Incompatible/legacy API]
```

```python
class OurLogger(Protocol):
    def log(self, msg: str) -> None: ...

class ThirdPartyLogger:               # adaptee: different method name
    def write_line(self, text): print(text)

class LoggerAdapter:                  # adapts to our interface
    def __init__(self, tp): self._tp = tp
    def log(self, msg): self._tp.write_line(msg)

logger: OurLogger = LoggerAdapter(ThirdPartyLogger())
```

**Why:** integrate external code without changing it or your code; isolates
vendor APIs behind a stable interface (also the essence of ports & adapters —
see [backend hexagonal](./backend-architecture.md#5-hexagonal--ports--adapters)).

---

## 8. Decorator (structural)

Add behavior to an object dynamically by wrapping it, keeping the same interface
(vs subclassing). Great for cross-cutting concerns like logging, caching, retry.

```mermaid
flowchart LR
    Client --> D1[Retry decorator] --> D2[Cache decorator] --> Core[Real service]
```

```python
import functools, time

def retry(times=3):                    # decorator adds retry behavior
    def wrap(fn):
        @functools.wraps(fn)
        def inner(*a, **k):
            for i in range(times):
                try: return fn(*a, **k)
                except Exception:
                    if i == times - 1: raise
                    time.sleep(2 ** i)
        return inner
    return wrap

@retry(times=3)
def fetch(url): ...
```

```ts
// Wrapping a service with a caching decorator (same interface)
class CachingTaskService implements TaskService {
  constructor(private inner: TaskService, private cache: Map<string, Task>) {}
  async get(id: string) {
    if (this.cache.has(id)) return this.cache.get(id)!;
    const t = await this.inner.get(id);
    this.cache.set(id, t);
    return t;
  }
}
```

**Why:** compose behaviors flexibly at runtime; avoids a combinatorial explosion
of subclasses. Interceptors/middleware are the decorator idea applied to requests.

---

## 9. Repository

Mediates between the domain and data mapping, giving a **collection-like
interface** for accessing domain objects — hiding persistence details.

```mermaid
flowchart LR
    Service --> Repo[Repository interface]
    Repo --> DB[(Database / ORM)]
```

```python
from typing import Protocol, Optional

class TaskRepository(Protocol):
    def add(self, task) -> None: ...
    def get(self, id: str) -> Optional[object]: ...
    def list(self) -> list: ...

class InMemoryTaskRepository:          # great for tests
    def __init__(self): self._data = {}
    def add(self, task): self._data[task.id] = task
    def get(self, id): return self._data.get(id)
    def list(self): return list(self._data.values())
```

**Why:** decouples business logic from storage; enables swapping DBs and testing
with in-memory fakes. Central to layered/clean architecture (see
[backend](./backend-architecture.md#3-layered-architecture-controller--service--repository)).

---

## 10. Dependency Injection

Provide a component's dependencies from the outside rather than constructing them
internally. A form of **Inversion of Control**.

```mermaid
flowchart LR
    Root[Composition root] -->|injects| Service
    Root -->|injects| Repo
    Repo --> Service
```

```python
# Constructor injection (preferred): dependencies are explicit + swappable
class TaskService:
    def __init__(self, repo: TaskRepository, notifier: Notifier):
        self._repo = repo
        self._notifier = notifier

# Wire once at the composition root
service = TaskService(repo=PostgresTaskRepo(), notifier=EmailNotifier())
# In tests:
service = TaskService(repo=InMemoryTaskRepository(), notifier=FakeNotifier())
```

Types: **constructor** (preferred), **setter**, and **interface** injection.
DI **containers** (Spring, NestJS, `dependency-injector`) automate wiring for
large apps.

**Why:** loose coupling, testability (inject fakes), single place to configure
the object graph. See [backend DI](./backend-architecture.md#7-dependency-injection).

---

## 11. Pattern selection & anti-patterns

### Quick map: problem → pattern
```
"I need exactly one shared instance"          → Singleton (or DI singleton)
"Creation logic is complex / varies"           → Factory / Builder
"Swap an algorithm at runtime"                  → Strategy
"React to state changes / events"               → Observer
"Make an incompatible API fit"                   → Adapter
"Add behavior without subclassing"               → Decorator
"Abstract data access"                           → Repository
"Provide dependencies externally"                → Dependency Injection
"Simplify a complex subsystem"                   → Facade
"Control access / add lazy-loading"              → Proxy
```

### Anti-patterns to avoid
- **God object** — one class doing everything (violates SRP).
- **Spaghetti / big ball of mud** — no structure.
- **Golden hammer** — forcing one pattern everywhere.
- **Over-engineering** — patterns for problems you don't have (violates YAGNI).
- **Service locator** — hidden global lookups instead of explicit DI.
- **Anemic domain model** — data classes with no behavior; logic scattered.

---

## 12. Interview questions

**Q1. Explain SOLID briefly.**
SRP (one reason to change), OCP (extend without modifying), LSP (subtypes
substitute base types safely), ISP (small focused interfaces), DIP (depend on
abstractions). Together they yield loosely coupled, testable, extensible code.

**Q2. Why is Singleton often considered an anti-pattern?**
It's global mutable state: it hides dependencies, complicates testing (shared
state across tests), can cause hidden coupling, and needs care for thread safety.
Prefer a DI-managed single instance so the dependency stays explicit and mockable.

**Q3. Strategy vs Factory — how do they differ?**
Factory is creational — it decides *which object to create*. Strategy is
behavioral — it selects *which algorithm to use* at runtime via a common
interface. They're often combined (a factory picks a strategy).

**Q4. When would you use the Decorator pattern?**
To add responsibilities (logging, caching, retry, auth) to an object dynamically
while preserving its interface, avoiding an explosion of subclasses. Middleware
and interceptors are decorators applied to requests.

**Q5. Adapter vs Decorator — both wrap an object?**
Yes, but intent differs: Adapter *changes* an interface to make incompatible
things work together; Decorator *keeps* the interface and *adds* behavior.

**Q6. What problem does the Observer pattern solve?**
Decoupling a subject from its dependents: observers subscribe and react to state
changes/events without the subject knowing their concrete types. Basis for
event-driven and reactive systems.

**Q7. Why use a Repository instead of calling the ORM directly?**
It abstracts persistence behind a collection-like interface, decoupling business
logic from storage, enabling DB swaps and fast unit tests with in-memory fakes,
and keeping SQL/ORM details out of the domain.

**Q8. What is Dependency Injection and Inversion of Control?**
DI supplies a component's dependencies from outside; IoC is the broader principle
of the framework/composition root controlling object creation and wiring rather
than the component. DI enables loose coupling and testability.

**Q9. Constructor vs setter injection?**
Constructor injection makes dependencies explicit and guarantees a fully-
initialized, immutable object — preferred. Setter injection allows optional or
reconfigurable dependencies but permits partially-constructed objects.

**Q10. How does DIP relate to the Repository and Adapter patterns?**
All invert dependencies onto abstractions: the service depends on a repository
*interface* (DIP), and adapters implement domain-owned interfaces (ports) so the
core never depends on concrete infrastructure — the basis of clean/hexagonal
architecture.

**Q11. Give an example of the Open/Closed Principle in practice.**
A payment processor that iterates over `PaymentMethod` implementations: adding
Apple Pay means writing a new class implementing the interface, with no changes
to existing processing code — open for extension, closed for modification.

**Q12. What are signs you're over-using patterns?**
Layers of indirection with no benefit, abstractions with a single implementation
"just in case," interfaces nobody swaps, and code that's hard to follow. Patterns
should reduce complexity for a real problem, not add ceremony (YAGNI/KISS).
