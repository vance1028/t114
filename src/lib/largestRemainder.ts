import type {
  AllocationInput,
  LargestRemainderPartyDetail,
  LargestRemainderResult,
  MethodId,
  QuotaMethod,
  SeatAllocation,
} from './types'
import { applyThreshold } from './threshold'
import { pickWinnerDeterministically } from './tieBreak'

function computeQuota(totalVotes: number, totalSeats: number, method: QuotaMethod): number {
  if (totalSeats <= 0) return 0
  if (totalVotes <= 0) return 0
  if (method === 'hare') {
    return totalVotes / totalSeats
  } else {
    return totalVotes / (totalSeats + 1) + Number.EPSILON
  }
}

export function computeLargestRemainder(
  input: AllocationInput,
  method: MethodId
): LargestRemainderResult {
  if (method !== 'hare' && method !== 'droop') {
    throw new Error(`Not a largest-remainder method: ${method}`)
  }
  const quotaMethod: QuotaMethod = method

  const { eligible, filtered, validTotalVotes } = applyThreshold(
    input.parties,
    input.thresholdPercent
  )
  const totalSeats = Math.max(0, Math.floor(input.totalSeats))
  const quota = computeQuota(validTotalVotes, totalSeats, quotaMethod)

  const ctx = { parties: input.parties }
  const details = new Map<string, LargestRemainderPartyDetail>()
  let autoSeatsSum = 0

  for (const p of input.parties) {
    const isEligible = eligible.some((e) => e.id === p.id)
    if (!isEligible) {
      details.set(p.id, {
        partyId: p.id,
        votes: Math.max(0, p.votes),
        quota,
        automaticSeats: 0,
        remainder: 0,
        additionalSeats: 0,
        totalSeats: 0,
        wonAdditional: false,
      })
      continue
    }
    const v = Math.max(0, p.votes)
    const raw = quota > 0 ? v / quota : 0
    const automatic = Math.floor(raw)
    const remainder = raw - automatic
    details.set(p.id, {
      partyId: p.id,
      votes: v,
      quota,
      automaticSeats: automatic,
      remainder,
      additionalSeats: 0,
      totalSeats: automatic,
      wonAdditional: false,
    })
    autoSeatsSum += automatic
  }

  let remaining = Math.max(0, totalSeats - autoSeatsSum)
  const remainingSeatsAfterAutomatic = remaining

  if (remaining > 0) {
    const eligibleList = [...eligible]
    eligibleList.sort((a, b) => {
      const ra = details.get(a.id)!.remainder
      const rb = details.get(b.id)!.remainder
      if (rb !== ra) return rb - ra
      if (b.votes !== a.votes) return b.votes - a.votes
      return a.id.localeCompare(b.id)
    })

    const eligibleIds = eligibleList.map((p) => p.id)

    let idx = 0
    while (remaining > 0 && idx < eligibleIds.length) {
      const currentRemainder = details.get(eligibleIds[idx])!.remainder
      const sameRemainderGroup: string[] = []
      for (let j = idx; j < eligibleIds.length; j++) {
        if (details.get(eligibleIds[j])!.remainder === currentRemainder) {
          sameRemainderGroup.push(eligibleIds[j])
        } else {
          break
        }
      }

      if (sameRemainderGroup.length === 1) {
        const pid = sameRemainderGroup[0]
        const d = details.get(pid)!
        d.additionalSeats += 1
        d.totalSeats += 1
        d.wonAdditional = true
        remaining -= 1
        idx += 1
      } else {
        const need = Math.min(remaining, sameRemainderGroup.length)
        const ordered = [...sameRemainderGroup]
        for (let k = 0; k < need; k++) {
          const { winner, tiedWith } = pickWinnerDeterministically(ordered, ctx)
          const d = details.get(winner)!
          d.additionalSeats += 1
          d.totalSeats += 1
          d.wonAdditional = true
          if (ordered.length > 1) {
            d.wonByTie = true
            d.tiedWithInRemainder = tiedWith
          }
          const wi = ordered.indexOf(winner)
          ordered.splice(wi, 1)
          remaining -= 1
          if (remaining === 0) break
        }
        idx += sameRemainderGroup.length
      }
    }
  }

  const detailsArr: LargestRemainderPartyDetail[] = input.parties.map(
    (p) => details.get(p.id)!
  )
  const allocations: SeatAllocation[] = detailsArr.map((d) => ({
    partyId: d.partyId,
    seats: d.totalSeats,
  }))

  return {
    method,
    allocations,
    quotaValue: quota,
    quotaMethod,
    details: detailsArr,
    remainingSeatsAfterAutomatic,
    filteredParties: filtered,
    validTotalVotes,
  }
}
