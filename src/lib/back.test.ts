import { describe, expect, it } from 'vitest'
import { parentRoute } from './back'

describe('parentRoute', () => {
  it('leaves the app from the chart', () => {
    expect(parentRoute('#/')).toBeUndefined()
    expect(parentRoute('')).toBeUndefined()
  })
  it('goes up from each tab to the chart', () => {
    for (const h of ['#/checkin', '#/insights', '#/settings']) expect(parentRoute(h)).toBe('/')
  })
  it('goes from a reflection back to the check-in', () => {
    expect(parentRoute('#/reflect/2026-12-08')).toBe('/checkin')
  })
})
