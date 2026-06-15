import type { AllocationInput, ParadoxCase, PartyList } from './types'
import { computeLargestRemainder } from './largestRemainder'
import { computeHighestAverage } from './highestAverage'
import type { MethodId } from './types'

export interface ParadoxDetectionConfig {
  rangeMultiplier?: [number, number]
  maxExtra?: number
}

const DEFAULT_CONFIG: Required<ParadoxDetectionConfig> = {
  rangeMultiplier: [0.75, 1.25],
  maxExtra: 10,
}

export function detectParadox(
  baseInput: AllocationInput,
  methodId: MethodId,
  config: ParadoxDetectionConfig = {}
): ParadoxCase | null {
  if (methodId !== 'hare' && methodId !== 'droop') {
    return null
  }
  const cfg = { ...DEFAULT_CONFIG, ...config }
  const baseSeats = Math.max(0, Math.floor(baseInput.totalSeats))
  if (baseSeats === 0) return null

  const lowerBound = Math.max(1, Math.floor(baseSeats * cfg.rangeMultiplier[0]))
  const upperBound = Math.min(
    baseSeats + cfg.maxExtra,
    Math.ceil(baseSeats * cfg.rangeMultiplier[1])
  )

  const partyById = new Map<string, PartyList>()
  for (const p of baseInput.parties) partyById.set(p.id, p)

  const compute = (seats: number) => {
    const inp = { ...baseInput, totalSeats: seats }
    const r =
      methodId === 'hare'
        ? computeLargestRemainder(inp, 'hare')
        : computeLargestRemainder(inp, 'droop')
    const map = new Map<string, number>()
    for (const a of r.allocations) map.set(a.partyId, a.seats)
    return map
  }

  const evidence: ParadoxCase['evidence'] = []

  for (let s = lowerBound; s < upperBound; s++) {
    const seatsAt = compute(s)
    const seatsAtPlus = compute(s + 1)
    for (const pid of baseInput.parties.map((p) => p.id)) {
      const a = seatsAt.get(pid) ?? 0
      const b = seatsAtPlus.get(pid) ?? 0
      if (b < a) {
        evidence.push({
          smallerSeats: s,
          largerSeats: s + 1,
          partyId: pid,
          partyName: partyById.get(pid)?.name ?? pid,
          seatsAtSmaller: a,
          seatsAtLarger: b,
        })
      }
    }
  }

  if (evidence.length === 0) return null

  return {
    type: 'alabama',
    description:
      '总席位数增加时，某名单席位反而减少（阿拉巴马悖论），这是最大余额法的已知缺陷。',
    evidence,
  }
}

export const BUILTIN_PARADOX_SCENARIOS: { name: string; input: AllocationInput; methods: MethodId[]; expected: string[] }[] = [
  {
    name: '阿拉巴马悖论（A=45, B=40, C=15，3席→4席，C从1席降为0）',
    input: {
      parties: [
        { id: 'A', name: 'A党', votes: 45 },
        { id: 'B', name: 'B党', votes: 40 },
        { id: 'C', name: 'C党', votes: 15 },
      ],
      totalSeats: 3,
      thresholdPercent: 0,
    },
    methods: ['hare', 'droop'],
    expected: ['C'],
  },
]

export { computeLargestRemainder, computeHighestAverage }
