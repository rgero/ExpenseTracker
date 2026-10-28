import { vi } from 'vitest'

export interface QueryResult {
  data?: unknown
  error?: unknown
}

type Call = [method: string, args: unknown[]]

export interface RecordedQuery {
  table: string
  calls: Call[]
}

// A chainable, awaitable stand-in for Supabase's query builder.
function createQuery(table: string, result: QueryResult, recorded: RecordedQuery[]) {
  const record: RecordedQuery = { table, calls: [] }
  recorded.push(record)
  const settled = { data: result.data ?? null, error: result.error ?? null }
  const proxy: unknown = new Proxy(
    {},
    {
      get(_target, method: string) {
        if (method === 'then') {
          return (resolve: (value: unknown) => unknown, reject: (reason: unknown) => unknown) =>
            Promise.resolve(settled).then(resolve, reject)
        }
        return (...args: unknown[]) => {
          record.calls.push([method, args])
          return proxy
        }
      },
    },
  )
  return proxy
}

export function createFakeSupabase(user: { id: string } | null = { id: 'user-me' }) {
  const tableResults = new Map<string, QueryResult[]>()
  const rpcResults = new Map<string, QueryResult>()
  const queries: RecordedQuery[] = []
  const state = { user, userError: null as unknown }

  const client = {
    from: vi.fn((table: string) =>
      createQuery(table, tableResults.get(table)?.shift() ?? {}, queries),
    ),
    rpc: vi.fn(async (name: string, _params?: unknown) => {
      const result = rpcResults.get(name) ?? {}
      return { data: result.data ?? null, error: result.error ?? null }
    }),
    auth: {
      getUser: vi.fn(async () => ({
        data: { user: state.user },
        error: state.userError,
      })),
    },
  }

  return {
    client,
    queries,
    /** Queue a result for the next `from(table)` call (FIFO). */
    queueTable(table: string, result: QueryResult) {
      tableResults.set(table, [...(tableResults.get(table) ?? []), result])
    },
    setRpc(name: string, result: QueryResult) {
      rpcResults.set(name, result)
    },
    setUser(next: { id: string } | null) {
      state.user = next
    },
    setUserError(error: unknown) {
      state.userError = error
    },
    queriesFor(table: string) {
      return queries.filter((query) => query.table === table)
    },
    callArgs(query: RecordedQuery, method: string) {
      return query.calls.find(([name]) => name === method)?.[1]
    },
  }
}
