import type {
  AllocationInput,
  HighestAverageResult,
  HighestAverageSeatRound,
  MethodId,
  PartyList,
  SeatAllocation,
} from './types'
import { applyThreshold } from './threshold'
import { pickWinnerDeterministically } from './tieBreak'

type DivisorFn = (seatsWonSoFar: number, isFirstSeat: boolean) => number

const DHONDT_DIVISOR: DivisorFn = (seats) => seats + 1
const SAINTE_LAGUE_DIVISOR: DivisorFn = (seats) => 2 * seats + 1
const MODIFIED_SAINTE_LAGUE_DIVISOR: DivisorFn = (seats, isFirst) =>
  isFirst ? 1.4 : 2 * seats + 1

function getDivisorFn(method: MethodId): DivisorFn {
  switch (method) {
    case 'dhondt':
      return DHONDT_DIVISOR
    case 'sainte-lague':
      return SAINTE_LAGUE_DIVISOR
    case 'modified-sainte-lague':
      return MODIFIED_SAINTE_LAGUE_DIVISOR
    default:
      throw new Error(`Not a highest-average method: ${method}`)
  }
}

export function computeHighestAverage(
  input: AllocationInput,
  method: MethodId
): HighestAverageResult {
  const divisorFn = getDivisorFn(method)
  const { eligible, filtered, validTotalVotes } = applyThreshold(
    input.parties,
    input.thresholdPercent
  )

  const allocMap = new Map<string, number>()
  eligible.forEach((p) => allocMap.set(p.id, 0))

  const rounds: HighestAverageSeatRound[] = []
  const totalSeats = Math.max(0, Math.floor(input.totalSeats))

  const ctx = { parties: input.parties }

  for (let seatNum = 1; seatNum <= totalSeats; seatNum++) {
    const quotients: HighestAverageSeatRound['quotients'] = []
    let maxQ = -Infinity
    const leaders: string[] = []

    for (const party of eligible) {
      const seatsWon = allocMap.get(party.id) ?? 0
      const isFirst = seatsWon === 0
      const divisor = divisorFn(seatsWon, isFirst)
      const q = party.votes / divisor
      quotients.push({
        partyId: party.id,
        quotient: q,
        divisor,
        currentSeats: seatsWon,
      })
      if (q > maxQ) {
        maxQ = q
        leaders.length = 0
        leaders.push(party.id)
      } else if (q === maxQ) {
        leaders.push(party.id)
      }
    }

    if (leaders.length === 0) break

    let winner: string
    let tiedWith: string[] = []
    let isTieWinner = false
    if (leaders.length === 1) {
      winner = leaders[0]
    } else {
      isTieWinner = true
      const tb = pickWinnerDeterministically(leaders, ctx)
      winner = tb.winner
      tiedWith = tb.tiedWith
    }

    const winningRow = quotients.find((q) => q.partyId === winner)!
    allocMap.set(winner, (allocMap.get(winner) ?? 0) + 1)

    rounds.push({
      seatNumber: seatNum,
      partyId: winner,
      quotient: winningRow.quotient,
      divisorUsed: winningRow.divisor,
      quotients: [...quotients].sort((a, b) => b.quotient - a.quotient),
      isTieWinner,
      tiedWith: tiedWith.length > 0 ? tiedWith : undefined,
    })
  }

  const allocations: SeatAllocation[] = input.parties.map((p) => ({
    partyId: p.id,
    seats: allocMap.get(p.id) ?? 0,
  }))

  return {
    method,
    allocations,
    rounds,
    filteredParties: filtered,
    validTotalVotes,
  }
}
