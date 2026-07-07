# GraphQL — Zero to Hero

## What is GraphQL & why use it

GraphQL is a **query language for APIs** and a runtime for executing those queries against your data. Unlike REST (many endpoints, fixed responses), GraphQL exposes a **single endpoint** where clients ask for exactly the data they need, in the shape they want.

**Core benefits:**
- **No over-fetching / under-fetching** — clients request precise fields.
- **Single round trip** — fetch related data in one query (no waterfalls).
- **Strongly typed schema** — self-documenting, introspectable contract.
- **Evolvable** — add fields without versioning; deprecate gradually.

**Where it fits in a fullstack app:** GraphQL is the **API layer** between frontend and backend data sources. A GraphQL server resolves queries by calling databases, REST services, or microservices.

```
[ Client: Apollo/urql ] ⇄ single /graphql endpoint ⇄ [ GraphQL server ]
                                                          │ resolvers
                                          ┌───────────────┼──────────────┐
                                        [ DB ]        [ REST API ]   [ Microservice ]
```

---

## GraphQL vs REST

| Aspect | REST | GraphQL |
|---|---|---|
| Endpoints | Many (`/users`, `/users/1/posts`) | One (`/graphql`) |
| Data shape | Fixed by server | Chosen by client |
| Over/under-fetching | Common | Avoided |
| Versioning | `/v1`, `/v2` | Evolve schema, deprecate fields |
| Caching | Easy (HTTP, URLs) | Needs client cache / persisted queries |
| File uploads / simple CRUD | Simpler | Extra setup |
| Learning curve | Lower | Higher |

**Use GraphQL** when clients need flexible, aggregated data across many resources (mobile, complex UIs). **Use REST** for simple CRUD, heavy caching needs, or file-centric APIs.

---

## Installation & Quick Start

Requires Node.js 18+. We'll use **Apollo Server** (server) and **Apollo Client** (client).

### macOS / Linux

```bash
mkdir gql-demo && cd gql-demo && npm init -y
npm install @apollo/server graphql
npm pkg set type=module
```

Minimal server:

```js
// server.js
import { ApolloServer } from '@apollo/server'
import { startStandaloneServer } from '@apollo/server/standalone'

const typeDefs = `#graphql
  type Query {
    hello: String
  }
`

const resolvers = {
  Query: {
    hello: () => 'Hello, GraphQL!'
  }
}

const server = new ApolloServer({ typeDefs, resolvers })
const { url } = await startStandaloneServer(server, { listen: { port: 4000 } })
console.log(`Server ready at ${url}`)   // Apollo Sandbox at http://localhost:4000
```

```bash
node server.js
```

---

## Core Concept 1: The Schema (SDL)

The schema defines the API's type system using **Schema Definition Language (SDL)**.

```graphql
# Scalar types: Int, Float, String, Boolean, ID
# Object types
type User {
  id: ID!              # ! means non-null
  name: String!
  email: String!
  age: Int             # nullable
  posts: [Post!]!      # non-null list of non-null Posts
}

type Post {
  id: ID!
  title: String!
  body: String!
  author: User!        # relationship
  published: Boolean!
}

# Enums
enum Role {
  ADMIN
  EDITOR
  VIEWER
}

# Input types — used as arguments for mutations
input CreateUserInput {
  name: String!
  email: String!
  role: Role = VIEWER  # default value
}

# Interfaces & unions
interface Node { id: ID! }
union SearchResult = User | Post

# Root operation types
type Query {
  users: [User!]!
  user(id: ID!): User
  search(term: String!): [SearchResult!]!
}

type Mutation {
  createUser(input: CreateUserInput!): User!
  deleteUser(id: ID!): Boolean!
}

type Subscription {
  userCreated: User!
}
```

**Non-null (`!`):** `String!` never returns null. `[Post!]!` = non-null list whose items are non-null.

---

## Core Concept 2: Queries

Clients request only the fields they need.

```graphql
# Basic query
query {
  users {
    id
    name
  }
}

# Query with arguments
query GetUser {
  user(id: "1") {
    name
    email
    posts {          # nested — fetched in ONE request
      title
      published
    }
  }
}

# Variables (preferred over inline values)
query GetUser($id: ID!) {
  user(id: $id) {
    name
  }
}
# variables: { "id": "1" }

# Aliases — fetch same field twice with different args
query {
  admin: user(id: "1") { name }
  guest: user(id: "2") { name }
}

# Fragments — reuse field selections
fragment UserFields on User {
  id
  name
  email
}
query {
  users { ...UserFields }
}

# Directives — @include / @skip conditionally
query GetUser($withPosts: Boolean!) {
  user(id: "1") {
    name
    posts @include(if: $withPosts) { title }
  }
}
```

---

## Core Concept 3: Mutations

Mutations change data (create/update/delete) and return the affected data.

```graphql
mutation CreateUser($input: CreateUserInput!) {
  createUser(input: $input) {
    id           # request fields to return after mutation
    name
    email
  }
}
# variables:
# { "input": { "name": "Ada", "email": "ada@example.com", "role": "ADMIN" } }

mutation {
  deleteUser(id: "1")
}
```

**Convention:** mutations take a single `input` object argument and return the modified entity (so clients can update caches).

---

## Core Concept 4: Resolvers

Resolvers are functions that fetch the data for each field. Each resolver receives four arguments:

```js
fieldResolver(parent, args, context, info)
```

- `parent` — the resolved value of the parent field.
- `args` — the field's arguments.
- `context` — shared per-request object (auth, db, dataloaders).
- `info` — query AST/metadata (rarely used).

```js
const users = [{ id: '1', name: 'Ada', email: 'ada@x.com' }]
const posts = [{ id: '10', title: 'GraphQL', authorId: '1', published: true }]

const resolvers = {
  Query: {
    users: () => users,
    user: (_parent, { id }) => users.find((u) => u.id === id),
  },

  Mutation: {
    createUser: (_parent, { input }, context) => {
      // context.user could enforce auth here
      const user = { id: String(users.length + 1), ...input }
      users.push(user)
      return user
    },
    deleteUser: (_parent, { id }) => {
      const i = users.findIndex((u) => u.id === id)
      if (i === -1) return false
      users.splice(i, 1)
      return true
    },
  },

  // Field resolver: resolves User.posts using the parent User
  User: {
    posts: (parent) => posts.filter((p) => p.authorId === parent.id),
  },

  // Resolve union type
  SearchResult: {
    __resolveType(obj) {
      return obj.email ? 'User' : 'Post'
    },
  },
}
```

### Context (auth, db)

```js
const { url } = await startStandaloneServer(server, {
  context: async ({ req }) => {
    const token = req.headers.authorization || ''
    const user = await getUserFromToken(token)   // your auth logic
    return { user, db }                          // available in every resolver
  },
})
```

### The N+1 problem & DataLoader

Field resolvers can cause many DB queries (one per parent). **DataLoader** batches and caches them.

```js
import DataLoader from 'dataloader'

// In context:
const postLoader = new DataLoader(async (userIds) => {
  const rows = await db.posts.findByUserIds(userIds)      // ONE batched query
  return userIds.map((id) => rows.filter((p) => p.userId === id))
})

// Resolver uses the loader:
const resolvers = {
  User: {
    posts: (parent, _args, { postLoader }) => postLoader.load(parent.id),
  },
}
```

---

## Core Concept 5: Subscriptions (real-time)

Subscriptions push data to clients over WebSockets when events occur.

```graphql
subscription {
  userCreated {
    id
    name
  }
}
```

```js
import { PubSub } from 'graphql-subscriptions'
const pubsub = new PubSub()

const resolvers = {
  Mutation: {
    createUser: (_p, { input }) => {
      const user = { id: '1', ...input }
      pubsub.publish('USER_CREATED', { userCreated: user })  // emit event
      return user
    },
  },
  Subscription: {
    userCreated: {
      subscribe: () => pubsub.asyncIterator(['USER_CREATED']),
    },
  },
}
```

Subscriptions require a WebSocket transport (`graphql-ws`) alongside the HTTP server. Use them for chat, notifications, live dashboards.

---

## Core Concept 6: Apollo Server (with Express)

```js
import express from 'express'
import http from 'http'
import cors from 'cors'
import { ApolloServer } from '@apollo/server'
import { expressMiddleware } from '@apollo/server/express4'
import { ApolloServerPluginDrainHttpServer } from '@apollo/server/plugin/drainHttpServer'

const app = express()
const httpServer = http.createServer(app)

const server = new ApolloServer({
  typeDefs,
  resolvers,
  plugins: [ApolloServerPluginDrainHttpServer({ httpServer })],
})
await server.start()

app.use('/graphql', cors(), express.json(),
  expressMiddleware(server, {
    context: async ({ req }) => ({ token: req.headers.authorization }),
  })
)

await new Promise((r) => httpServer.listen({ port: 4000 }, r))
console.log('Ready at http://localhost:4000/graphql')
```

---

## Core Concept 7: Apollo Client (React)

```bash
npm install @apollo/client graphql
```

```tsx
// client.ts
import { ApolloClient, InMemoryCache, HttpLink } from '@apollo/client'

export const client = new ApolloClient({
  link: new HttpLink({ uri: 'http://localhost:4000/graphql' }),
  cache: new InMemoryCache(),   // normalized cache
})
```

```tsx
// App.tsx
import { ApolloProvider } from '@apollo/client'
import { client } from './client'

function Root() {
  return (
    <ApolloProvider client={client}>
      <Users />
    </ApolloProvider>
  )
}
```

### useQuery

```tsx
import { gql, useQuery } from '@apollo/client'

const GET_USERS = gql`
  query GetUsers {
    users { id name email }
  }
`

function Users() {
  const { loading, error, data, refetch } = useQuery(GET_USERS)
  if (loading) return <p>Loading…</p>
  if (error) return <p>Error: {error.message}</p>
  return (
    <>
      <button onClick={() => refetch()}>Refresh</button>
      <ul>{data.users.map((u) => <li key={u.id}>{u.name}</li>)}</ul>
    </>
  )
}
```

### useMutation with cache update

```tsx
import { gql, useMutation } from '@apollo/client'

const CREATE_USER = gql`
  mutation CreateUser($input: CreateUserInput!) {
    createUser(input: $input) { id name email }
  }
`

function AddUser() {
  const [createUser, { loading }] = useMutation(CREATE_USER, {
    // Update the normalized cache after mutation
    update(cache, { data: { createUser } }) {
      cache.modify({
        fields: {
          users(existing = []) {
            const ref = cache.writeFragment({
              data: createUser,
              fragment: gql`fragment NewUser on User { id name email }`,
            })
            return [...existing, ref]
          },
        },
      })
    },
  })

  return (
    <button
      disabled={loading}
      onClick={() =>
        createUser({ variables: { input: { name: 'Ada', email: 'a@x.com' } } })
      }
    >
      Add
    </button>
  )
}
```

### Variables & polling

```tsx
const { data } = useQuery(GET_USER, {
  variables: { id: '1' },
  pollInterval: 5000,             // refetch every 5s
  fetchPolicy: 'cache-and-network',
})
```

---

## Best Practices

- **Design schema around the domain**, not your database tables.
- Use **input types** for mutation arguments; return the modified object.
- Solve N+1 with **DataLoader** (batch + cache per request).
- **Paginate** large lists (cursor-based / Relay connections).
- Put cross-cutting concerns (auth, db, loaders) in **context**.
- Use **non-null (`!`)** deliberately — a nullable field lets you return partial data on errors.
- **Deprecate** with `@deprecated(reason: "...")` instead of versioning.
- Limit query depth/complexity to prevent abusive queries.
- Handle errors with typed error results or `errors` array; avoid leaking internals.

## Common Pitfalls

- **N+1 queries** from naive field resolvers (use DataLoader).
- Over-nesting queries → expensive/slow (enforce depth limits).
- Exposing the whole DB schema (leaks internal structure).
- Forgetting caching strategy → redundant network calls.
- Making everything non-null, so one null crashes the whole response.
- No pagination on unbounded lists.

---

## Cheat Sheet

```text
type / input / enum / interface / union     schema building blocks
Query / Mutation / Subscription             root operation types
!                                           non-null
[T!]!                                       non-null list of non-null items
resolver(parent, args, context, info)       resolver signature
query ($v: Type!) { field(arg: $v) { … } }  variables
fragment X on Type { … }  ...X              reuse selections
@include(if:) / @skip(if:) / @deprecated     directives
DataLoader                                  batch to fix N+1
useQuery / useMutation / useSubscription    Apollo Client hooks
InMemoryCache                               normalized client cache
```

---

## Interview Questions

**1. What is GraphQL and how does it differ from REST?**
GraphQL is a typed query language with a single endpoint where clients specify exactly which fields they need, eliminating over/under-fetching. REST uses multiple fixed endpoints returning server-defined shapes. GraphQL trades easier HTTP caching for query flexibility.

**2. What are the three root operation types?**
`Query` (read data), `Mutation` (write/modify data), and `Subscription` (real-time updates over a persistent connection like WebSockets).

**3. What is a resolver and its arguments?**
A resolver is a function that returns the value for a field. It receives `(parent, args, context, info)`: the parent's resolved value, field arguments, a shared per-request context (auth/db), and query metadata.

**4. What is the N+1 problem and how do you fix it?**
When resolving a list, a per-item field resolver fires one DB query per parent (1 + N). DataLoader batches these into a single query per tick and caches results per request, eliminating the explosion.

**5. What does the `!` mean in the schema?**
Non-null. `String!` guarantees a non-null value; `[Post!]!` is a non-null list of non-null items. If a non-null field resolves to null, GraphQL propagates the error up to the nearest nullable parent.

**6. Why use input types for mutations?**
Input types group and validate arguments into a single structured object, keeping mutation signatures clean, reusable, and easier to evolve.

**7. How does GraphQL handle versioning?**
Typically it doesn't version. You add new fields/types without breaking existing queries and mark obsolete fields with `@deprecated(reason: ...)`, letting clients migrate gradually.

**8. What is the purpose of the context object?**
Context is a per-request object shared across all resolvers. It's where you put the authenticated user, database connections, and DataLoader instances so resolvers can access them without global state.

**9. How do subscriptions work?**
They maintain a persistent connection (usually WebSocket via `graphql-ws`). The server publishes events to a PubSub channel; subscribed clients receive pushed updates. Used for chat, notifications, live data.

**10. What are fragments and why use them?**
Fragments are reusable named selections of fields on a type. They reduce duplication across queries and pair with UI components (colocation) so each component declares its own data needs.

**11. What are the downsides of GraphQL?**
Harder HTTP caching, added server complexity, potential for expensive nested queries (needs depth/complexity limiting), N+1 pitfalls, and file uploads require extra handling.

**12. How does Apollo Client caching work?**
`InMemoryCache` normalizes results by type and `id` into a flat store. Queries read from cache first (based on `fetchPolicy`), and mutations can update the cache so the UI reflects changes without refetching.

**13. What are directives? Give examples.**
Directives annotate the schema or query to alter execution: `@include(if:)` / `@skip(if:)` conditionally include fields, `@deprecated` marks fields obsolete, and custom directives can enforce auth or formatting.

**14. How do you secure a GraphQL API?**
Authenticate in context (tokens), authorize per-field/resolver, limit query depth and complexity, disable introspection in production if needed, rate-limit, use persisted queries, and validate inputs.

**15. How do you paginate in GraphQL?**
Common patterns are offset-based (`limit`/`offset`) and cursor-based (Relay-style connections with `edges`, `node`, `pageInfo`, `endCursor`, `hasNextPage`). Cursor pagination scales better and handles inserts reliably.
