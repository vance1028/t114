import type { PartyList } from './types'

export function applyThreshold(
  parties: PartyList[],
  thresholdPercent: number | undefined
): { eligible: PartyList[]; filtered: string[]; validTotalVotes: number } {
  if (!thresholdPercent || thresholdPercent <= 0) {
    const total = parties.reduce((s, p) => s + Math.max(0, p.votes), 0)
    return { eligible: parties.filter(p => p.votes > 0), filtered: [], validTotalVotes: total }
  }
  const totalVotes = parties.reduce((s, p) => s + Math.max(0, p.votes), 0)
  if (totalVotes === 0) {
    return { eligible: [], filtered: parties.map(p => p.id), validTotalVotes: 0 }
  }
  const cutoff = (thresholdPercent / 100) * totalVotes
  const eligible: PartyList[] = []
  const filtered: string[] = []
  let validTotal = 0
  for (const p of parties) {
    const v = Math.max(0, p.votes)
    if (v >= cutoff && v > 0) {
      eligible.push({ ...p, votes: v })
      validTotal += v
    } else {
      filtered.push(p.id)
    }
  }
  return { eligible, filtered, validTotalVotes: validTotal }
}
