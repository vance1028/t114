export interface PartyList {
  id: string
  name: string
  votes: number
}

export interface AllocationInput {
  parties: PartyList[]
  totalSeats: number
  thresholdPercent?: number
}

export interface SeatAllocation {
  partyId: string
  seats: number
}

export type MethodId =
  | 'dhondt'
  | 'sainte-lague'
  | 'modified-sainte-lague'
  | 'hare'
  | 'droop'

export interface HighestAverageSeatRound {
  seatNumber: number
  partyId: string
  quotient: number
  divisorUsed: number
  quotients: Array<{ partyId: string; quotient: number; divisor: number; currentSeats: number }>
  isTieWinner: boolean
  tiedWith?: string[]
}

export interface HighestAverageResult {
  method: MethodId
  allocations: SeatAllocation[]
  rounds: HighestAverageSeatRound[]
  filteredParties: string[]
  validTotalVotes: number
}

export type QuotaMethod = 'hare' | 'droop'

export interface LargestRemainderPartyDetail {
  partyId: string
  votes: number
  quota: number
  automaticSeats: number
  remainder: number
  additionalSeats: number
  totalSeats: number
  wonAdditional: boolean
  wonByTie?: boolean
  tiedWithInRemainder?: string[]
}

export interface LargestRemainderResult {
  method: MethodId
  allocations: SeatAllocation[]
  quotaValue: number
  quotaMethod: QuotaMethod
  details: LargestRemainderPartyDetail[]
  remainingSeatsAfterAutomatic: number
  filteredParties: string[]
  validTotalVotes: number
}

export type AllocationResult = HighestAverageResult | LargestRemainderResult

export interface DisproportionalityScore {
  gallagherIndex: number
  totalVotes: number
  voteShares: Record<string, number>
  seatShares: Record<string, number>
  deviations: Record<string, number>
}

export interface ParadoxCase {
  type: 'alabama'
  description: string
  evidence: {
    smallerSeats: number
    largerSeats: number
    partyId: string
    partyName: string
    seatsAtSmaller: number
    seatsAtLarger: number
  }[]
}

export interface MethodComparison {
  method: MethodId
  result: AllocationResult
  disproportionality: DisproportionalityScore
}

export interface SavedScenario {
  id: string
  name: string
  createdAt: number
  updatedAt: number
  input: AllocationInput
  selectedMethods: MethodId[]
}
