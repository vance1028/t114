import type { PartyList } from './types'

export interface TieBreakContext {
  parties: PartyList[]
}

export function stableTieBreakOrder(
  partyIds: string[],
  ctx: TieBreakContext
): string[] {
  const byId = new Map(ctx.parties.map(p => [p.id, p]))
  const arr = [...partyIds]
  arr.sort((a, b) => {
    const pa = byId.get(a)
    const pb = byId.get(b)
    if (!pa || !pb) return a.localeCompare(b)
    if (pa.votes !== pb.votes) return pb.votes - pa.votes
    if (pa.name !== pb.name) return pa.name.localeCompare(pb.name, 'zh-Hans-CN')
    return a.localeCompare(b)
  })
  return arr
}

export function pickWinnerDeterministically(
  candidates: string[],
  ctx: TieBreakContext
): { winner: string; tiedWith: string[] } {
  if (candidates.length === 0) throw new Error('No candidate for tie-break')
  const ordered = stableTieBreakOrder(candidates, ctx)
  const winner = ordered[0]
  const tiedWith = ordered.slice(1)
  return { winner, tiedWith }
}
