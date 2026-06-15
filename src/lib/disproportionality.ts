import type { AllocationInput, DisproportionalityScore, SeatAllocation } from './types'

export function computeGallagher(
  input: AllocationInput,
  allocations: SeatAllocation[]
): DisproportionalityScore {
  const totalVotes = input.parties.reduce((s, p) => s + Math.max(0, p.votes), 0)
  const totalSeats = allocations.reduce((s, a) => s + a.seats, 0)

  const voteShares: Record<string, number> = {}
  const seatShares: Record<string, number> = {}
  const deviations: Record<string, number> = {}
  let sumSq = 0

  for (const party of input.parties) {
    const v = Math.max(0, party.votes)
    const vs = totalVotes > 0 ? (v / totalVotes) * 100 : 0
    const seatAlloc = allocations.find((a) => a.partyId === party.id)
    const seats = seatAlloc?.seats ?? 0
    const ss = totalSeats > 0 ? (seats / totalSeats) * 100 : 0
    voteShares[party.id] = vs
    seatShares[party.id] = ss
    const diff = vs - ss
    deviations[party.id] = diff
    sumSq += diff * diff
  }

  return {
    gallagherIndex: Math.sqrt(sumSq / 2),
    totalVotes,
    voteShares,
    seatShares,
    deviations,
  }
}

export function formatScore(n: number): string {
  if (!isFinite(n)) return '—'
  return n.toFixed(3)
}
