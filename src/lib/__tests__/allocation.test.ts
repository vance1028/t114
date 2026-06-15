import { describe, it, expect } from 'vitest'
import { computeHighestAverage } from '../highestAverage'
import { computeLargestRemainder } from '../largestRemainder'
import { applyThreshold } from '../threshold'
import { computeGallagher } from '../disproportionality'
import { detectParadox, BUILTIN_PARADOX_SCENARIOS } from '../paradox'
import { pickWinnerDeterministically, stableTieBreakOrder } from '../tieBreak'
import type { AllocationInput, PartyList, MethodId } from '../types'

const mk = (entries: Array<[string, number]>): PartyList[] =>
  entries.map(([name, votes]) => ({
    id: name,
    name,
    votes,
  }))

describe('Threshold filtering', () => {
  it('filters parties below percentage cutoff of total votes', () => {
    const parties = mk([
      ['A', 60000],
      ['B', 30000],
      ['C', 8000],
      ['D', 2000],
    ])
    const { eligible, filtered, validTotalVotes } = applyThreshold(parties, 5)
    expect(filtered).toEqual(['D'])
    expect(eligible.map((p) => p.id)).toEqual(['A', 'B', 'C'])
    expect(validTotalVotes).toBe(98000)
  })

  it('no threshold keeps everyone', () => {
    const parties = mk([
      ['A', 100],
      ['B', 1],
    ])
    const r = applyThreshold(parties, 0)
    expect(r.filtered).toEqual([])
    expect(r.eligible).toHaveLength(2)
  })

  it('zero votes are always filtered', () => {
    const parties = mk([
      ['A', 100],
      ['B', 0],
    ])
    const r = applyThreshold(parties, undefined)
    expect(r.filtered).toEqual([])
    expect(r.eligible.map((p) => p.id)).toEqual(['A'])
  })
})

describe('Tie-break determinism', () => {
  it('stableTieBreakOrder sorts by votes desc, then name, then id', () => {
    const parties: PartyList[] = [
      { id: 'a', name: 'Beta', votes: 100 },
      { id: 'b', name: 'Alpha', votes: 100 },
      { id: 'c', name: 'Gamma', votes: 200 },
    ]
    const order = stableTieBreakOrder(['a', 'b', 'c'], { parties })
    expect(order).toEqual(['c', 'b', 'a'])
  })

  it('pickWinnerDeterministically picks consistently', () => {
    const parties = mk([
      ['X', 100],
      ['Y', 100],
    ])
    for (let i = 0; i < 20; i++) {
      const r1 = pickWinnerDeterministically(['X', 'Y'], { parties })
      const r2 = pickWinnerDeterministically(['Y', 'X'], { parties })
      expect(r1.winner).toBe(r2.winner)
      expect(r1.winner).toBe('X')
    }
  })
})

describe("D'Hondt method", () => {
  // 经典算例: 100k,80k,30k,20k 共8席
  // 席1: A=100k/1=100k 胜
  // 席2: B=80k/1=80k 胜
  // 席3: A=100k/2=50k 胜
  // 席4: B=80k/2=40k 胜
  // 席5: A=100k/3≈33333 胜
  // 席6: C=30k/1=30k 胜
  // 席7: B=80k/3≈26667 胜
  // 席8: A=100k/4=25k 胜 (A=25k > D=20k)
  // 顺序: A,B,A,B,A,C,B,A → A=4, B=3, C=1, D=0
  const input: AllocationInput = {
    parties: mk([
      ['A', 100000],
      ['B', 80000],
      ['C', 30000],
      ['D', 20000],
    ]),
    totalSeats: 8,
  }

  it('gives known answer 4-3-1-0', () => {
    const r = computeHighestAverage(input, 'dhondt')
    const seats = Object.fromEntries(r.allocations.map((a) => [a.partyId, a.seats]))
    expect(seats).toEqual({ A: 4, B: 3, C: 1, D: 0 })
  })

  it('seat-by-seat allocation sequence is correct', () => {
    const r = computeHighestAverage(input, 'dhondt')
    const seq = r.rounds.map((rd) => rd.partyId)
    expect(seq).toEqual(['A', 'B', 'A', 'B', 'A', 'C', 'B', 'A'])
  })

  it('each round reports quotient and divisor', () => {
    const r = computeHighestAverage(input, 'dhondt')
    const seat6 = r.rounds[5]
    expect(seat6.partyId).toBe('C')
    expect(seat6.quotient).toBe(30000)
    expect(seat6.divisorUsed).toBe(1)
  })

  it('round count equals total seats', () => {
    const r = computeHighestAverage(input, 'dhondt')
    expect(r.rounds.length).toBe(8)
  })

  it('same input many times → identical output', () => {
    const first = JSON.stringify(computeHighestAverage(input, 'dhondt'))
    for (let i = 0; i < 30; i++) {
      expect(JSON.stringify(computeHighestAverage(input, 'dhondt'))).toBe(first)
    }
  })
})

describe('Sainte-Laguë method', () => {
  // 相同数据 100k,80k,30k,20k 共8席，除数1,3,5,7...
  // 席1: A=100k/1=100k
  // 席2: B=80k/1=80k
  // 席3: A=100k/3≈33333
  // 席4: C=30k/1=30k
  // 席5: B=80k/3≈26667
  // 席6: A=100k/5=20k 与 D=20k/1=20k 并列 → A胜(票多)
  // 席7: D=20k/1=20k (A下一个是100k/7≈14286)
  // 席8: B=80k/5=16k
  // 顺序: A, B, A, C, B, A, D, B → A=3, B=3, C=1, D=1
  const input: AllocationInput = {
    parties: mk([
      ['A', 100000],
      ['B', 80000],
      ['C', 30000],
      ['D', 20000],
    ]),
    totalSeats: 8,
  }

  it('gives known answer 3-3-1-1', () => {
    const r = computeHighestAverage(input, 'sainte-lague')
    const seats = Object.fromEntries(r.allocations.map((a) => [a.partyId, a.seats]))
    expect(seats).toEqual({ A: 3, B: 3, C: 1, D: 1 })
  })

  it('seat sequence is A B A C B A D B', () => {
    const r = computeHighestAverage(input, 'sainte-lague')
    const seq = r.rounds.map((rd) => rd.partyId)
    expect(seq).toEqual(['A', 'B', 'A', 'C', 'B', 'A', 'D', 'B'])
  })

  it('seat 6 marked as tie-win for A over D', () => {
    const r = computeHighestAverage(input, 'sainte-lague')
    expect(r.rounds[5].seatNumber).toBe(6)
    expect(r.rounds[5].partyId).toBe('A')
    expect(r.rounds[5].isTieWinner).toBe(true)
    expect(r.rounds[5].tiedWith).toEqual(['D'])
  })

  it('consistent across 30 runs', () => {
    const first = JSON.stringify(computeHighestAverage(input, 'sainte-lague'))
    for (let i = 0; i < 30; i++) {
      expect(JSON.stringify(computeHighestAverage(input, 'sainte-lague'))).toBe(first)
    }
  })
})

describe('Modified Sainte-Laguë (first divisor 1.4)', () => {
  // 简化算例：A=100, B=80, C=20，5席
  // 首除数1.4，后续3,5,7...
  // 初始商数：A=100/1.4≈71.428, B=80/1.4≈57.143, C=20/1.4≈14.286
  // 第1席 A(71.428)  → 后续 A=100/3≈33.33
  // 第2席 B(57.143)  → 后续 B=80/3≈26.67
  // 第3席 A(33.33)   → 后续 A=100/5=20
  // 第4席 B(26.67)   → 后续 B=80/5=16
  // 第5席 A(20)      → C=14.29
  // 结果：A=3, B=2, C=0
  const input: AllocationInput = {
    parties: mk([
      ['A', 100],
      ['B', 80],
      ['C', 20],
    ]),
    totalSeats: 5,
  }

  it('uses 1.4 as first divisor', () => {
    const r = computeHighestAverage(input, 'modified-sainte-lague')
    const seats = Object.fromEntries(r.allocations.map((a) => [a.partyId, a.seats]))
    expect(seats).toEqual({ A: 3, B: 2, C: 0 })
  })

  it('first round divisor for each party is 1.4', () => {
    const r = computeHighestAverage(input, 'modified-sainte-lague')
    for (const row of r.rounds[0].quotients) {
      if (row.currentSeats === 0) {
        expect(row.divisor).toBe(1.4)
      }
    }
  })
})

describe('Largest Remainder: Hare quota', () => {
  // 教科书标准: A=340k, B=280k, C=160k, D=120k, E=100k, 10席
  // Hare = 1_000_000/10 = 100_000
  // 整数席: A=3(余40k), B=2(余80k), C=1(余60k), D=1(余20k), E=1(余0) → 8席，余2
  // 余数最大2家: B(80k) + C(60k)
  // 结果: A=3, B=3, C=2, D=1, E=1
  const input: AllocationInput = {
    parties: mk([
      ['A', 340000],
      ['B', 280000],
      ['C', 160000],
      ['D', 120000],
      ['E', 100000],
    ]),
    totalSeats: 10,
  }

  it('quota = 100_000', () => {
    const r = computeLargestRemainder(input, 'hare')
    expect(r.quotaValue).toBe(100000)
  })

  it('automatic seats and remainders correct', () => {
    const r = computeLargestRemainder(input, 'hare')
    const d = Object.fromEntries(r.details.map((d) => [d.partyId, d]))
    expect(d.A.automaticSeats).toBe(3)
    expect(d.A.remainder).toBeCloseTo(0.4, 6)
    expect(d.B.automaticSeats).toBe(2)
    expect(d.B.remainder).toBeCloseTo(0.8, 6)
    expect(d.C.automaticSeats).toBe(1)
    expect(d.C.remainder).toBeCloseTo(0.6, 6)
    expect(r.remainingSeatsAfterAutomatic).toBe(2)
  })

  it('final seats 3-3-2-1-1', () => {
    const r = computeLargestRemainder(input, 'hare')
    const seats = Object.fromEntries(r.allocations.map((a) => [a.partyId, a.seats]))
    expect(seats).toEqual({ A: 3, B: 3, C: 2, D: 1, E: 1 })
  })

  it('additional seats go to B and C', () => {
    const r = computeLargestRemainder(input, 'hare')
    const wonAdditional = r.details.filter((d) => d.wonAdditional).map((d) => d.partyId).sort()
    expect(wonAdditional).toEqual(['B', 'C'])
  })

  it('consistent across 30 runs', () => {
    const first = JSON.stringify(computeLargestRemainder(input, 'hare'))
    for (let i = 0; i < 30; i++) {
      expect(JSON.stringify(computeLargestRemainder(input, 'hare'))).toBe(first)
    }
  })
})

describe('Largest Remainder: Droop quota', () => {
  // 同 Hare 用算例: 100万票 / Droop = 1_000_000/(10+1) + eps ≈ 90909.0909...
  // A=340000/90909.09 ≈ 3.74  → 整3 余0.74
  // B=280000/90909.09 ≈ 3.08  → 整3 余0.08
  // C=160000/90909.09 ≈ 1.76  → 整1 余0.76
  // D=120000/90909.09 ≈ 1.32  → 整1 余0.32
  // E=100000/90909.09 ≈ 1.10  → 整1 余0.10
  // 整数席合计 3+3+1+1+1 = 9 → 余1
  // 余数最大: C(0.76) > A(0.74) > D(0.32) > E(0.10) > B(0.08)
  // 补C → A=3, B=3, C=2, D=1, E=1
  const input: AllocationInput = {
    parties: mk([
      ['A', 340000],
      ['B', 280000],
      ['C', 160000],
      ['D', 120000],
      ['E', 100000],
    ]),
    totalSeats: 10,
  }

  it('Droop quota = V/(S+1)+epsilon ≈ 90909.09', () => {
    const r = computeLargestRemainder(input, 'droop')
    expect(r.quotaValue).toBeCloseTo(90909.090909, 4)
  })

  it('B gets 3 automatic seats with Droop (vs 2 with Hare)', () => {
    const r = computeLargestRemainder(input, 'droop')
    const d = Object.fromEntries(r.details.map((d) => [d.partyId, d]))
    expect(d.B.automaticSeats).toBe(3)
    expect(d.B.remainder).toBeLessThan(0.1)
  })

  it('final seats 3-3-2-1-1', () => {
    const r = computeLargestRemainder(input, 'droop')
    const seats = Object.fromEntries(r.allocations.map((a) => [a.partyId, a.seats]))
    expect(seats).toEqual({ A: 3, B: 3, C: 2, D: 1, E: 1 })
  })

  it('additional seat won by C only', () => {
    const r = computeLargestRemainder(input, 'droop')
    const won = r.details.filter((d) => d.wonAdditional).map((d) => d.partyId)
    expect(won).toEqual(['C'])
  })
})

describe('Ties in quotients handled deterministically (D\u2019Hondt)', () => {
  // 完全对称并列: A=100, B=100, 分3席
  // D'Hondt 商数:
  // 席1: A=100, B=100 → 并列。按确定性规则A优先 → A
  // 席2: A=100/2=50, B=100 → B优先 → B
  // 席3: A=50, B=100/2=50 → 并列。A优先 → A
  // 结果 A=2, B=1
  const input: AllocationInput = {
    parties: mk([
      ['A', 100],
      ['B', 100],
    ]),
    totalSeats: 3,
  }

  it('A wins both tie seats → A=2, B=1', () => {
    const r = computeHighestAverage(input, 'dhondt')
    const seats = Object.fromEntries(r.allocations.map((a) => [a.partyId, a.seats]))
    expect(seats).toEqual({ A: 2, B: 1 })
  })

  it('seat 1 and seat 3 are marked as tie-wins for A', () => {
    const r = computeHighestAverage(input, 'dhondt')
    expect(r.rounds[0].isTieWinner).toBe(true)
    expect(r.rounds[0].tiedWith).toEqual(['B'])
    expect(r.rounds[2].isTieWinner).toBe(true)
  })
})

describe('Ties in remainders handled deterministically (Hare)', () => {
  // A=350, B=250, C=200, 共800票, 8席
  // Hare = 100
  // 整: A=3(余0.5), B=2(余0.5), C=2(余0) → 共7席，余1
  // 余数 A,B 同0.5 → 确定性A胜
  const input: AllocationInput = {
    parties: mk([
      ['A', 350],
      ['B', 250],
      ['C', 200],
    ]),
    totalSeats: 8,
  }

  it('A wins tie, gets 4; B=2; C=2', () => {
    const r = computeLargestRemainder(input, 'hare')
    const seats = Object.fromEntries(r.allocations.map((a) => [a.partyId, a.seats]))
    expect(seats).toEqual({ A: 4, B: 2, C: 2 })
  })
})

describe('Gallagher disproportionality index', () => {
  it('perfectly proportional gives index = 0', () => {
    const input: AllocationInput = {
      parties: mk([
        ['A', 60],
        ['B', 40],
      ]),
      totalSeats: 10,
    }
    const allocs = [
      { partyId: 'A', seats: 6 },
      { partyId: 'B', seats: 4 },
    ]
    const g = computeGallagher(input, allocs)
    expect(g.gallagherIndex).toBe(0)
  })

  it('index is small but nonzero for typical deviation', () => {
    const input: AllocationInput = {
      parties: mk([
        ['A', 55],
        ['B', 45],
      ]),
      totalSeats: 10,
    }
    const allocs = [
      { partyId: 'A', seats: 6 },
      { partyId: 'B', seats: 4 },
    ]
    // A得票55%，席位60% → 偏差5；B得票45%，席位40% → 偏差-5
    // sqrt((25+25)/2) = sqrt(25) = 5
    const g = computeGallagher(input, allocs)
    expect(g.gallagherIndex).toBeCloseTo(5, 6)
  })

  it('numerical value matches formula', () => {
    const input: AllocationInput = {
      parties: mk([
        ['A', 340000],
        ['B', 280000],
        ['C', 160000],
        ['D', 120000],
        ['E', 100000],
      ]),
      totalSeats: 10,
    }
    const allocs = [
      { partyId: 'A', seats: 3 },
      { partyId: 'B', seats: 3 },
      { partyId: 'C', seats: 2 },
      { partyId: 'D', seats: 1 },
      { partyId: 'E', seats: 1 },
    ]
    // vote%: 34,28,16,12,10; seat%: 30,30,20,10,10
    // deviations: 4, -2, -4, 2, 0
    // sum sq = 16 + 4 + 16 + 4 + 0 = 40;  /2=20; sqrt=~4.472
    const g = computeGallagher(input, allocs)
    expect(g.gallagherIndex).toBeCloseTo(Math.sqrt(20), 4)
  })
})

describe('Alabama paradox detection', () => {
  // 构造阿拉巴马悖论经典: A=45, B=40, C=15 (100票)
  // S=3 Hare: 配额≈33.33 → A=1余11.67, B=1余6.67, C=0余15 → 余1给C → A=1,B=1,C=1
  // S=4 Hare: 配额25 → A=1余20, B=1余15, C=0余15 → 余1，A余20最大 → A=2,B=1,C=0
  // C从1→0
  const paradoxInput: AllocationInput = {
    parties: mk([
      ['A', 45],
      ['B', 40],
      ['C', 15],
    ]),
    totalSeats: 3,
  }

  it('detects Alabama paradox for Hare around S=3..4', () => {
    const p = detectParadox(paradoxInput, 'hare', {
      rangeMultiplier: [1, 1.5],
      maxExtra: 2,
    })
    expect(p).not.toBeNull()
    const foundC = p!.evidence.find((e) => e.partyId === 'C')
    expect(foundC).toBeDefined()
    expect(foundC!.smallerSeats).toBe(3)
    expect(foundC!.largerSeats).toBe(4)
    expect(foundC!.seatsAtSmaller).toBe(1)
    expect(foundC!.seatsAtLarger).toBe(0)
  })

  it('builtin scenario detects paradox', () => {
    const sc = BUILTIN_PARADOX_SCENARIOS[0]
    const p = detectParadox(sc.input, 'hare', {
      rangeMultiplier: [1, 1.5],
      maxExtra: 5,
    })
    expect(p).not.toBeNull()
  })

  it('highest-average methods report null (not susceptible in usual cases)', () => {
    const p = detectParadox(paradoxInput, 'dhondt')
    expect(p).toBeNull()
  })
})

describe('End-to-end comparison consistency', () => {
  const input: AllocationInput = {
    parties: mk([
      ['红党', 47000],
      ['蓝党', 30000],
      ['绿党', 16000],
      ['黄党', 7000],
    ]),
    totalSeats: 20,
    thresholdPercent: 3,
  }

  const allMethods: MethodId[] = ['dhondt', 'sainte-lague', 'modified-sainte-lague', 'hare', 'droop']

  it('every method allocates exactly totalSeats, no more no less', () => {
    for (const m of allMethods) {
      const r =
        m === 'hare' || m === 'droop'
          ? computeLargestRemainder(input, m)
          : computeHighestAverage(input, m)
      const total = r.allocations.reduce((s, a) => s + a.seats, 0)
      expect(total).toBe(input.totalSeats)
    }
  })

  it('黄党 (7% below not; actually 7000/100000 = 7%, threshold=3% - 黄党通过)', () => {
    const r = computeHighestAverage(input, 'dhondt')
    expect(r.filteredParties).toEqual([])
  })

  it('黄党 below 8% threshold → filtered', () => {
    const r = computeHighestAverage({ ...input, thresholdPercent: 8 }, 'dhondt')
    expect(r.filteredParties).toContain('黄党')
  })
})
