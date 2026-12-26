import { fireEvent, render } from '@testing-library/react'
import { expect, it } from 'vitest'

import { AssetImage } from './AssetImage'

it('tries the small copy of a crest, then the original, then the drawn one', () => {
  const crest = 'https://a.espncdn.com/i/teamlogos/soccer/500/132.png'
  const image = render(<AssetImage src={crest} fallbackSrc={[crest, 'data:image/svg+xml,x']} alt="" />).container.querySelector('img')!
  expect(image.src).toBe('https://a.espncdn.com/combiner/i?img=/i/teamlogos/soccer/500/132.png&w=200&h=200')
  fireEvent.error(image)
  expect(image.src).toBe(crest)
  fireEvent.error(image)
  expect(image.src).toBe('data:image/svg+xml,x')
  // The last source stays, whatever happens.
  fireEvent.error(image)
  expect(image.src).toBe('data:image/svg+xml,x')
})
