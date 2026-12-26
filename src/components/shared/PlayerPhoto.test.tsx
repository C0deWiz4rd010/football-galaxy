import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, waitFor } from '@testing-library/react'
import { expect, it, vi } from 'vitest'

import { PlayerPhoto } from './PlayerPhoto'

vi.mock('@/lib/playerPhotos', async (load) => ({
  ...(await load<typeof import('@/lib/playerPhotos')>()),
  loadPlayerPhotos: async () => ({ '1': 'a/ab/Jane.jpg' }),
}))

const show = (id: string) =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <PlayerPhoto player={{ id, leagueId: 'bundesliga', name: 'Jane Doe' }} color="#123456" size={40} />
    </QueryClientProvider>,
  ).container

it('shows the photo, and the avatar once the photo fails', async () => {
  const container = show('espn-1')
  await waitFor(() => expect(container.querySelector('img')?.src).toContain('250px-Jane.jpg'))
  fireEvent.error(container.querySelector('img')!)
  expect(container.querySelector('img')?.src).toMatch(/commons\/a\/ab\/Jane\.jpg$/)
  fireEvent.error(container.querySelector('img')!)
  expect(container.querySelector('img')?.src).toMatch(/^data:image\/svg/)
})

it('requests nothing for a player without a photo', async () => {
  const container = show('espn-2')
  await waitFor(() => expect(container.querySelector('img')?.src).toMatch(/^data:image\/svg/))
})
