import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const createClient = vi.fn(() => ({ marker: 'client' }))
vi.mock('@supabase/supabase-js', () => ({ createClient }))

beforeEach(() => {
  vi.resetModules()
  createClient.mockClear()
})

afterEach(() => {
  vi.unstubAllEnvs()
})

describe('isSupabaseConfigured', () => {
  it('is false without env values', async () => {
    vi.stubEnv('VITE_SUPABASE_URL', '')
    vi.stubEnv('VITE_SUPABASE_ANON_KEY', '')
    const { isSupabaseConfigured } = await import('../../src/services/supabase.ts')
    expect(isSupabaseConfigured()).toBe(false)
  })

  it('is false when only one value is set', async () => {
    vi.stubEnv('VITE_SUPABASE_URL', 'https://x.supabase.co')
    vi.stubEnv('VITE_SUPABASE_ANON_KEY', '')
    const { isSupabaseConfigured } = await import('../../src/services/supabase.ts')
    expect(isSupabaseConfigured()).toBe(false)
  })

  it('is true when both are set', async () => {
    vi.stubEnv('VITE_SUPABASE_URL', 'https://x.supabase.co')
    vi.stubEnv('VITE_SUPABASE_ANON_KEY', 'key')
    const { isSupabaseConfigured } = await import('../../src/services/supabase.ts')
    expect(isSupabaseConfigured()).toBe(true)
  })
})

describe('getSupabaseClient', () => {
  it('throws a helpful error when not configured', async () => {
    vi.stubEnv('VITE_SUPABASE_URL', '')
    vi.stubEnv('VITE_SUPABASE_ANON_KEY', '')
    const { getSupabaseClient } = await import('../../src/services/supabase.ts')
    expect(() => getSupabaseClient()).toThrow('Supabase is not configured')
    expect(createClient).not.toHaveBeenCalled()
  })

  it('creates the client once and reuses it', async () => {
    vi.stubEnv('VITE_SUPABASE_URL', 'https://x.supabase.co')
    vi.stubEnv('VITE_SUPABASE_ANON_KEY', 'key')
    const { getSupabaseClient } = await import('../../src/services/supabase.ts')
    const first = getSupabaseClient()
    expect(getSupabaseClient()).toBe(first)
    expect(createClient).toHaveBeenCalledTimes(1)
    expect(createClient).toHaveBeenCalledWith('https://x.supabase.co', 'key')
  })
})
