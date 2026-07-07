# Software Testing — Zero to Hero

## What is testing & why it matters

Testing is the practice of verifying that software behaves as expected. Automated tests give you a **safety net**: they catch regressions, document intended behavior, enable confident refactoring, and speed up development in the long run.

**Where it fits in a fullstack app:** every layer gets tested —
- **Frontend:** components (React/Vue), hooks, user flows.
- **Backend:** functions, API endpoints, database interactions.
- **End-to-end:** the whole system as a user experiences it.

```
Frontend tests  ──┐
Backend tests   ──┤──> CI pipeline runs all tests on every commit ──> deploy with confidence
E2E tests       ──┘
```

---

## The Testing Pyramid

A guideline for the **proportion** of test types:

```
        /\
       /  \      E2E  (few)      — slow, brittle, high confidence, full stack
      /----\
     /      \    Integration     — moderate; multiple units together
    /--------\
   /          \  Unit  (many)    — fast, isolated, cheap
  /____________\
```

- **Unit tests (most):** test one function/component in isolation. Fast, run constantly.
- **Integration tests (some):** test how units work together (e.g., API + DB, component + store).
- **E2E tests (few):** drive a real browser through real flows. Slow but high-fidelity.

**Anti-pattern — the "ice cream cone":** too many slow E2E tests, too few unit tests → slow, flaky suite. Favor many fast unit tests.

---

## Types of Tests

| Type | Scope | Speed | Tools |
|---|---|---|---|
| Unit | Single function/component | Fast | pytest, Jest, Vitest |
| Integration | Multiple modules / API+DB | Medium | pytest, supertest, Testcontainers |
| E2E | Full app via browser | Slow | Playwright, Cypress |
| Smoke | Critical happy paths | Fast-ish | any |
| Regression | Previously-fixed bugs | varies | any |
| Snapshot | UI output comparison | Fast | Jest/Vitest |
| Performance/Load | Throughput/latency | Slow | k6, Locust |

---

## Core Concepts

- **AAA pattern:** *Arrange* (set up), *Act* (execute), *Assert* (verify).
- **Test isolation:** tests shouldn't depend on each other or shared mutable state.
- **Fixtures:** reusable setup (data, connections) provided to tests.
- **Mocks/Stubs/Spies/Fakes:** test doubles that replace real dependencies.
  - *Stub:* returns canned values.
  - *Mock:* stub + verifies interactions (was it called? with what?).
  - *Spy:* wraps a real function to record calls.
  - *Fake:* a lightweight working implementation (e.g., in-memory DB).
- **Coverage:** percentage of code exercised by tests (line/branch/function).
- **TDD:** write the test first, then code to pass it.

---

## Part 1: pytest (Python)

### Install & run

```bash
pip install pytest pytest-cov
pytest                    # discover & run test_*.py / *_test.py
pytest -v                 # verbose
pytest tests/test_math.py::test_add   # run one test
pytest -k "add and not sub"           # keyword filter
pytest --cov=myapp --cov-report=term-missing   # coverage
```

### Basic tests

```python
# calc.py
def add(a, b):
    return a + b

def divide(a, b):
    if b == 0:
        raise ValueError("cannot divide by zero")
    return a / b
```

```python
# test_calc.py
import pytest
from calc import add, divide

def test_add():
    # Arrange / Act / Assert
    assert add(2, 3) == 5

def test_divide_by_zero_raises():
    with pytest.raises(ValueError, match="divide by zero"):
        divide(1, 0)
```

### Parametrized tests

```python
import pytest
from calc import add

@pytest.mark.parametrize("a, b, expected", [
    (1, 2, 3),
    (0, 0, 0),
    (-1, 1, 0),
    (100, 200, 300),
])
def test_add_many(a, b, expected):
    assert add(a, b) == expected
```

### Fixtures

```python
import pytest

@pytest.fixture
def sample_user():
    return {"id": 1, "name": "Ada", "roles": ["admin"]}

@pytest.fixture
def db_connection():
    conn = create_connection()      # setup
    yield conn                      # provide to test
    conn.close()                    # teardown after test

def test_user_is_admin(sample_user):
    assert "admin" in sample_user["roles"]
```

Fixture scopes: `function` (default), `class`, `module`, `session`. Use `conftest.py` to share fixtures across files.

### Mocking with `unittest.mock`

```python
from unittest.mock import patch, MagicMock
import myapp

# Patch an external API call
@patch("myapp.requests.get")
def test_fetch_user(mock_get):
    mock_get.return_value.status_code = 200
    mock_get.return_value.json.return_value = {"id": 1, "name": "Ada"}

    user = myapp.fetch_user(1)

    assert user["name"] == "Ada"
    mock_get.assert_called_once_with("https://api.example.com/users/1")

# Using pytest-mock's `mocker` fixture (cleaner)
def test_send_email(mocker):
    mock_send = mocker.patch("myapp.smtp.send")
    myapp.notify("hi")
    mock_send.assert_called_once()
```

### Testing exceptions, approx, marks

```python
import pytest

def test_float():
    assert 0.1 + 0.2 == pytest.approx(0.3)

@pytest.mark.skip(reason="not implemented yet")
def test_future(): ...

@pytest.mark.xfail(reason="known bug #123")
def test_known_bug(): assert broken() == 1
```

### Testing a Flask/FastAPI endpoint (integration)

```python
# FastAPI example
from fastapi.testclient import TestClient
from main import app

client = TestClient(app)

def test_create_user():
    resp = client.post("/users", json={"name": "Ada"})
    assert resp.status_code == 201
    assert resp.json()["name"] == "Ada"
```

---

## Part 2: Jest / Vitest (JavaScript/TypeScript)

**Jest** and **Vitest** share nearly identical APIs. Vitest is Vite-native and faster for Vite projects.

### Install

```bash
# Vitest
npm i -D vitest @vitest/coverage-v8
# Jest
npm i -D jest @types/jest ts-jest
```

Run:

```bash
npx vitest            # watch mode
npx vitest run        # single run
npx vitest --coverage
npx jest
```

### Basic tests

```ts
// math.ts
export const add = (a: number, b: number) => a + b
export const isEven = (n: number) => n % 2 === 0
```

```ts
// math.test.ts
import { describe, it, expect } from 'vitest'   // (or from '@jest/globals')
import { add, isEven } from './math'

describe('math', () => {
  it('adds numbers', () => {
    expect(add(2, 3)).toBe(5)
  })

  it.each([
    [2, true],
    [3, false],
    [0, true],
  ])('isEven(%i) === %s', (n, expected) => {
    expect(isEven(n)).toBe(expected)
  })
})
```

### Common matchers

```ts
expect(value).toBe(4)                  // strict equality (===)
expect(obj).toEqual({ a: 1 })          // deep equality
expect(arr).toContain('x')
expect(str).toMatch(/regex/)
expect(fn).toThrow('error message')
expect(value).toBeTruthy()
expect(value).toBeNull()
expect(mockFn).toHaveBeenCalledWith(1, 2)
expect(promise).resolves.toBe(42)      // async
await expect(fn()).rejects.toThrow()
```

### Setup / teardown

```ts
import { beforeEach, afterEach, beforeAll, afterAll } from 'vitest'

beforeAll(() => { /* once before all */ })
beforeEach(() => { /* before each test */ })
afterEach(() => { /* cleanup after each */ })
afterAll(() => { /* once after all */ })
```

### Mocking

```ts
import { vi, describe, it, expect } from 'vitest'

// Mock a module
vi.mock('./api', () => ({
  fetchUser: vi.fn(() => Promise.resolve({ id: 1, name: 'Ada' })),
}))

// Spy on a method
const spy = vi.spyOn(console, 'log')
doThing()
expect(spy).toHaveBeenCalled()

// Mock timers
vi.useFakeTimers()
setTimeout(cb, 1000)
vi.advanceTimersByTime(1000)
expect(cb).toHaveBeenCalled()
vi.useRealTimers()

// Mock fetch
global.fetch = vi.fn(() =>
  Promise.resolve({ ok: true, json: () => Promise.resolve([{ id: 1 }]) })
) as any
```

### Async tests

```ts
it('resolves data', async () => {
  const data = await fetchData()
  expect(data.length).toBeGreaterThan(0)
})
```

---

## Part 3: React Testing Library (RTL)

RTL tests components **the way users use them** — by querying visible text, roles, and labels rather than internal implementation.

```bash
npm i -D @testing-library/react @testing-library/user-event @testing-library/jest-dom jsdom
```

```tsx
// Button.tsx
export function Button({ onClick }: { onClick: () => void }) {
  return <button onClick={onClick}>Submit</button>
}
```

```tsx
// Button.test.tsx
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, it, expect, vi } from 'vitest'
import { Button } from './Button'

describe('Button', () => {
  it('calls onClick when clicked', async () => {
    const handleClick = vi.fn()
    render(<Button onClick={handleClick} />)

    // Query by accessible role/name (preferred)
    const btn = screen.getByRole('button', { name: /submit/i })
    await userEvent.click(btn)

    expect(handleClick).toHaveBeenCalledOnce()
  })
})
```

### Query priority (most → least preferred)

```text
getByRole  >  getByLabelText  >  getByPlaceholderText  >  getByText  >  getByTestId
```

- `getBy*` — throws if not found (assert presence).
- `queryBy*` — returns null if absent (assert absence).
- `findBy*` — async, waits for element to appear.

### Testing async UI & forms

```tsx
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

it('loads and displays users', async () => {
  render(<UserList />)
  // waits for async data
  expect(await screen.findByText('Ada')).toBeInTheDocument()
})

it('submits a form', async () => {
  render(<LoginForm onSubmit={onSubmit} />)
  await userEvent.type(screen.getByLabelText(/email/i), 'a@x.com')
  await userEvent.type(screen.getByLabelText(/password/i), 'secret')
  await userEvent.click(screen.getByRole('button', { name: /log in/i }))
  await waitFor(() => expect(onSubmit).toHaveBeenCalled())
})
```

---

## Part 4: End-to-End (Playwright)

```bash
npm init playwright@latest
npx playwright test
npx playwright test --ui        # interactive
```

```ts
// e2e/login.spec.ts
import { test, expect } from '@playwright/test'

test('user can log in', async ({ page }) => {
  await page.goto('http://localhost:5173/login')
  await page.getByLabel('Email').fill('ada@example.com')
  await page.getByLabel('Password').fill('secret')
  await page.getByRole('button', { name: 'Log in' }).click()

  await expect(page).toHaveURL(/dashboard/)
  await expect(page.getByText('Welcome, Ada')).toBeVisible()
})
```

E2E tests run the real app + browser. Keep them focused on critical user journeys.

---

## Part 5: Coverage

```bash
# Python
pytest --cov=myapp --cov-report=html    # open htmlcov/index.html

# JS
npx vitest run --coverage
```

Coverage metrics: **line**, **branch** (both sides of `if`), **function**, **statement**. Aim for meaningful coverage (~70–85%) but remember: **100% coverage ≠ bug-free**. Coverage shows what ran, not whether assertions are meaningful. Prioritize testing critical logic and edge cases.

---

## Part 6: TDD (Test-Driven Development)

The **Red → Green → Refactor** cycle:

1. **Red** — write a failing test for the next small behavior.
2. **Green** — write the minimum code to make it pass.
3. **Refactor** — clean up code and tests while staying green.

```ts
// 1. RED — test first (fizzbuzz doesn't exist yet)
it('returns Fizz for multiples of 3', () => {
  expect(fizzbuzz(3)).toBe('Fizz')
})

// 2. GREEN — minimal implementation
function fizzbuzz(n: number) {
  if (n % 3 === 0) return 'Fizz'
  return String(n)
}

// 3. REFACTOR — add more tests, generalize, keep passing
```

**Benefits:** forces you to define behavior first, yields high coverage naturally, produces testable/decoupled designs, and gives fast feedback.

---

## Best Practices

- Follow **AAA** (Arrange, Act, Assert) and one logical assertion focus per test.
- Test **behavior**, not implementation details (survives refactors).
- Keep tests **isolated** and **deterministic** (no shared state, no real network/time).
- Use **descriptive names** (`test_returns_401_when_token_missing`).
- **Mock external dependencies** (APIs, time, randomness), not the code under test.
- Prefer **many unit tests**, some integration, few E2E (the pyramid).
- Run tests in **CI** on every push; fail the build on failures.
- Cover **edge cases** and **error paths**, not just the happy path.
- Query by **role/label** in UI tests, avoid brittle selectors.

## Common Pitfalls

- Testing implementation details → brittle tests that break on refactor.
- Flaky tests from real timers, network, ordering, or animations.
- Over-mocking → tests pass but real integration breaks.
- Chasing 100% coverage with meaningless assertions.
- Slow, over-large E2E suites (ice-cream-cone anti-pattern).
- Shared mutable state leaking between tests.
- Asserting on exact snapshots that change constantly (snapshot churn).

---

## Cheat Sheet

```text
PYTEST
  assert x == y                 basic assertion
  pytest.raises(Err)            expect exception
  @pytest.mark.parametrize      data-driven tests
  @pytest.fixture / yield       setup/teardown
  mocker.patch / @patch         mocking
  --cov=pkg                     coverage

JEST / VITEST
  describe / it / test          structure
  expect(x).toBe / toEqual      assertions
  it.each([...])                parametrized
  vi.fn() / vi.mock() / spyOn   mocking
  beforeEach / afterEach        setup/teardown
  useFakeTimers                 control time

REACT TESTING LIBRARY
  render(<C/>)                  mount component
  screen.getByRole/Text/Label   queries (getBy/queryBy/findBy)
  userEvent.click/type          user interactions
  waitFor / findBy              async

PLAYWRIGHT
  page.goto / getByRole / fill / click
  expect(page).toHaveURL / toBeVisible
```

---

## Interview Questions

**1. What is the testing pyramid?**
A guideline for test distribution: many fast unit tests at the base, fewer integration tests in the middle, and a small number of slow, high-fidelity E2E tests at the top. It balances speed, cost, and confidence.

**2. Difference between unit, integration, and E2E tests?**
Unit tests verify a single isolated piece of code; integration tests verify multiple units working together (e.g., API + DB); E2E tests drive the whole system through a real UI as a user would.

**3. What is the AAA pattern?**
Arrange (set up inputs/state), Act (execute the code under test), Assert (verify the outcome). It keeps tests readable and focused.

**4. Mock vs stub vs spy vs fake?**
A stub returns canned data; a mock is a stub that also verifies interactions; a spy records calls to a (possibly real) function; a fake is a lightweight working implementation (e.g., in-memory DB).

**5. Why mock dependencies?**
To isolate the unit under test from slow, non-deterministic, or external systems (network, time, randomness, DB), making tests fast, reliable, and focused on the target logic.

**6. What does code coverage tell you (and not tell you)?**
It shows which lines/branches executed during tests. It does NOT guarantee correctness — code can run without meaningful assertions. High coverage with weak assertions still misses bugs.

**7. What is TDD and its cycle?**
Test-Driven Development: write a failing test (Red), write minimal code to pass (Green), then Refactor while keeping tests green. It drives design and yields natural test coverage.

**8. What makes a test flaky and how do you fix it?**
Nondeterminism: real timers, network calls, random data, timezone/ordering dependencies, or race conditions. Fix by mocking time/network, using fixed seeds, awaiting async properly, and isolating state.

**9. What is React Testing Library's philosophy?**
Test components the way users interact with them — query by accessible role, label, and text rather than internal state or CSS selectors — so tests remain valid through refactors.

**10. `getBy` vs `queryBy` vs `findBy` in RTL?**
`getBy` throws if the element is missing (assert presence synchronously), `queryBy` returns null (assert absence), and `findBy` returns a promise that waits for the element (assert async appearance).

**11. How do you test asynchronous code?**
Use `async/await` with the framework's async matchers (`resolves`/`rejects`), `waitFor`/`findBy` for UI, and mock timers or network. Ensure you await the promise so assertions run after completion.

**12. What is a fixture?**
Reusable setup code that provides test dependencies (data, connections, configured objects) and handles teardown. In pytest, fixtures are injected by parameter name; they promote DRY, isolated tests.

**13. What is parametrized testing?**
Running the same test logic over multiple input/expected pairs (`@pytest.mark.parametrize`, `it.each`). It reduces duplication and improves edge-case coverage.

**14. How much should you test — what's a good coverage target?**
Focus on meaningful coverage of critical logic and edge cases, commonly ~70–85%. Chasing 100% often yields low-value tests. Prioritize risk and complexity over a raw percentage.

**15. What is the difference between a smoke test and a regression test?**
A smoke test quickly verifies that critical happy-path functionality works (build sanity). A regression test guards a previously fixed bug or existing behavior so it doesn't break again.
