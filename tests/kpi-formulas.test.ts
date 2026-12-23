import { describe, expect, it } from 'vitest'
import { KPI_FORMULAS } from '@/lib/kpi-formulas'

describe('kpi-formulas', () => {
  it('calculates return rates deterministically', () => {
    expect(KPI_FORMULAS.returnRatePercent(200, 10)).toBe(5)
    expect(KPI_FORMULAS.returnRatePercent(0, 10)).toBe(0)
    expect(KPI_FORMULAS.categoryReturnRateRatio(50, 5)).toBe(0.1)
  })

  it('uses deterministic scatter sampling by customerId sort', () => {
    const sampled = KPI_FORMULAS.deterministicScatterSample(
      [{ customerId: 'c-20' }, { customerId: 'c-01' }, { customerId: 'c-10' }],
      2
    )
    expect(sampled).toEqual([{ customerId: 'c-01' }, { customerId: 'c-10' }])
  })
})

describe('kpi-formulas averages and category totals', () => {
  it('guards against division by zero', () => {
    expect(KPI_FORMULAS.safeAverage(100, 4)).toBe(25)
    expect(KPI_FORMULAS.safeAverage(100, 0)).toBe(0)
    expect(KPI_FORMULAS.categoryReturnRateRatio(0, 5)).toBe(0)
  })

  it('totals orders, returns and revenue per category', () => {
    const orders = [
      { category: 'Electronics', isReturned: false, revenue: 100 },
      { category: 'Electronics', isReturned: true, revenue: 50 },
      { category: 'Books', isReturned: false, revenue: 20 },
    ] as unknown as Parameters<typeof KPI_FORMULAS.categoryTotals>[0]
    const totals = KPI_FORMULAS.categoryTotals(orders)
    expect([...totals.values()]).toEqual([
      { orders: 2, returns: 1, revenue: 150 },
      { orders: 1, returns: 0, revenue: 20 },
    ])
  })
})
