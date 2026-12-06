import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/preact'
import { Transactions } from './Transactions'
import { txs, userCats, viewY, viewM, lang, swipeNav } from '../state/store'
import { makeTx, makeCat } from '../test-utils/setup'

vi.mock('../state/store', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../state/store')>()
  return { ...actual, openM: vi.fn() }
})

const originalVibrate = navigator.vibrate

function swipe(el: Element, from: number, to: number) {
  fireEvent.touchStart(el, { touches: [{ clientX: from }] })
  fireEvent.touchEnd(el, { changedTouches: [{ clientX: to }] })
}

describe('Transactions page', () => {
  beforeEach(() => {
    lang.value = 'en'
    vi.clearAllMocks()
    userCats.value = [makeCat({ id: 'food', en: 'Food', emoji: '🍔' })]
    viewY.value = 2025
    viewM.value = 0
    txs.value = []
    swipeNav.value = true
    navigator.vibrate = vi.fn()
  })

  afterEach(() => {
    navigator.vibrate = originalVibrate
  })

  it('shows the empty state when no transactions exist for the month', () => {
    render(<Transactions />)
    expect(screen.getByText(/No transactions yet/)).toBeTruthy()
  })

  it('renders a row per transaction in the view month', () => {
    txs.value = [
      makeTx({ id: 't1', category: 'food', date: '2025-01-10', amount: 12 }),
      makeTx({ id: 't2', category: 'food', date: '2025-01-20', amount: 8 }),
    ]
    render(<Transactions />)
    expect(screen.getAllByText('Food')).toHaveLength(2)
    expect(screen.getByText('2025-01-10')).toBeTruthy()
    expect(screen.getByText('2025-01-20')).toBeTruthy()
  })

  it('groups transactions by day with a per-day subtotal', () => {
    txs.value = [
      makeTx({ id: 't1', category: 'food', date: '2025-01-10', amount: 12 }),
      makeTx({ id: 't2', category: 'food', date: '2025-01-10', amount: 8 }),
    ]
    render(<Transactions />)
    expect(screen.getByText('2025-01-10')).toBeTruthy()
    expect(screen.getByText('−20.00', { selector: '.day-total' })).toBeTruthy()
  })

  it('opens the detail modal with the clicked transaction', async () => {
    const { openM } = await import('../state/store')
    const tx = makeTx({ id: 't1', category: 'food', date: '2025-01-10', amount: 12 })
    txs.value = [tx]
    render(<Transactions />)
    fireEvent.click(screen.getByText('Food').closest('.row-item')!)
    expect(openM).toHaveBeenCalledWith('detail', { detailTx: tx })
  })

  it('renders Chinese category labels when lang is zh', () => {
    userCats.value = [makeCat({ id: 'food', en: 'Food', zh: '餐饮', emoji: '🍔' })]
    lang.value = 'zh'
    txs.value = [makeTx({ id: 't1', category: 'food', date: '2025-01-10' })]
    render(<Transactions />)
    expect(screen.getByText('餐饮')).toBeTruthy()
    expect(screen.queryByText('Food')).toBeNull()
  })

  it('renders the freq badge for generated recurring occurrences only', () => {
    txs.value = [
      makeTx({ id: 'tpl', category: 'food', date: '2024-12-05', freq: 'monthly' }),
      makeTx({ id: 'real', category: 'food', date: '2025-01-10' }),
    ]
    const { container } = render(<Transactions />)
    expect(container.querySelectorAll('.freq-badge')).toHaveLength(1)
    expect(container.querySelectorAll('.row-item')).toHaveLength(2)
  })

  it('renders the note in row-sub only when present', () => {
    txs.value = [
      makeTx({ id: 't1', category: 'food', date: '2025-01-10', note: 'lunch with team' }),
      makeTx({ id: 't2', category: 'food', date: '2025-01-11', note: '' }),
    ]
    const { container } = render(<Transactions />)
    const subs = container.querySelectorAll('.row-sub')
    expect(subs).toHaveLength(1)
    expect(subs[0].textContent).toBe('lunch with team')
  })

  it('renders the right icon and color per category', () => {
    userCats.value = [
      makeCat({ id: 'food', en: 'Food', emoji: '🍔' }),
      makeCat({ id: 'bus', en: 'Transport', emoji: '🚌' }),
    ]
    txs.value = [
      makeTx({ id: 't1', category: 'food', date: '2025-01-10' }),
      makeTx({ id: 't2', category: 'bus', date: '2025-01-11' }),
    ]
    const { container } = render(<Transactions />)
    const icons = [...container.querySelectorAll<HTMLElement>('.row-icon')]
    const byEmoji = (e: string) => icons.find(i => i.textContent === e)
    expect(byEmoji('🍔')).toBeTruthy()
    expect(byEmoji('🚌')).toBeTruthy()
    expect(byEmoji('🍔')?.getAttribute('style')).not.toBe(byEmoji('🚌')?.getAttribute('style'))
    expect(screen.getByText('Transport')).toBeTruthy()
  })

  it('swiping left advances the month and vibrates', () => {
    const { container } = render(<Transactions />)
    swipe(container.firstElementChild as Element, 200, 100)
    expect(viewM.value).toBe(1)
    expect(viewY.value).toBe(2025)
    expect(navigator.vibrate).toHaveBeenCalledWith(10)
  })

  it('swiping right goes back a month, rolling over the year', () => {
    const { container } = render(<Transactions />)
    swipe(container.firstElementChild as Element, 100, 200)
    expect(viewM.value).toBe(11)
    expect(viewY.value).toBe(2024)
    expect(navigator.vibrate).toHaveBeenCalledTimes(1)
  })

  it('ignores swipes when swipeNav is off', () => {
    swipeNav.value = false
    const { container } = render(<Transactions />)
    swipe(container.firstElementChild as Element, 200, 100)
    expect(viewM.value).toBe(0)
    expect(navigator.vibrate).not.toHaveBeenCalled()
  })

  it('ignores swipes shorter than the threshold', () => {
    const { container } = render(<Transactions />)
    swipe(container.firstElementChild as Element, 100, 60)
    swipe(container.firstElementChild as Element, 100, 150)
    expect(viewM.value).toBe(0)
    expect(navigator.vibrate).not.toHaveBeenCalled()
  })

  it('does not throw when navigator.vibrate is undefined', () => {
    Object.defineProperty(navigator, 'vibrate', { value: undefined, configurable: true, writable: true })
    const { container } = render(<Transactions />)
    expect(() => swipe(container.firstElementChild as Element, 200, 100)).not.toThrow()
    expect(viewM.value).toBe(1)
  })

  it('MonthNav buttons change the viewed month', () => {
    render(<Transactions />)
    fireEvent.click(screen.getByText('›'))
    expect(viewM.value).toBe(1)
    fireEvent.click(screen.getByText('‹'))
    fireEvent.click(screen.getByText('‹'))
    expect(viewM.value).toBe(11)
    expect(viewY.value).toBe(2024)
  })
})
