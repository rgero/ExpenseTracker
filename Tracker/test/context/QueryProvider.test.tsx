import { useQueryClient } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { QueryProvider } from '../../src/context/QueryProvider.tsx'

function Defaults() {
  const options = useQueryClient().getDefaultOptions().queries
  return <p>{`${options?.staleTime}/${options?.retry}`}</p>
}

describe('QueryProvider', () => {
  it('provides a query client with a one-minute stale time and one retry', () => {
    render(<QueryProvider><Defaults /></QueryProvider>)
    expect(screen.getByText('60000/1')).toBeInTheDocument()
  })

  it('shares one client across renders', () => {
    let first: unknown
    let second: unknown
    function Capture({ onClient }: { onClient: (c: unknown) => void }) {
      onClient(useQueryClient())
      return null
    }
    render(<QueryProvider><Capture onClient={(c) => (first = c)} /></QueryProvider>)
    render(<QueryProvider><Capture onClient={(c) => (second = c)} /></QueryProvider>)
    expect(first).toBe(second)
  })
})
