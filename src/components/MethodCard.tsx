import { useMemo, useState } from 'react'
import type {
  AllocationInput,
  HighestAverageResult,
  LargestRemainderResult,
  MethodComparison,
  PartyList,
} from '../lib/types'
import { METHOD_LABEL, METHOD_CATEGORY } from '../lib/index'
import { formatScore } from '../lib/disproportionality'

interface Props {
  comp: MethodComparison
  input: AllocationInput
  isBestScore: boolean
  isWorstScore: boolean
}

export default function MethodCard({ comp, input, isBestScore, isWorstScore }: Props) {
  const [open, setOpen] = useState(false)
  const { result, disproportionality, method } = comp
  const parties = input.parties
  const totalVotes = parties.reduce((s, p) => s + Math.max(0, p.votes), 0)
  const totalSeats = result.allocations.reduce((s, a) => s + a.seats, 0)
  const filteredSet = new Set(result.filteredParties)
  const partyById = useMemo(() => {
    const m = new Map<string, PartyList>()
    parties.forEach((p) => m.set(p.id, p))
    return m
  }, [parties])
  const allocById = useMemo(() => {
    const m = new Map<string, number>()
    result.allocations.forEach((a) => m.set(a.partyId, a.seats))
    return m
  }, [result])

  const categoryClass =
    METHOD_CATEGORY[method] === 'highest-average' ? '' : 'warn'
  const tagClass = isBestScore ? 'good' : isWorstScore ? 'warn' : categoryClass
  const tagLabel = isBestScore
    ? `Gallagher ${formatScore(disproportionality.gallagherIndex)} · 最比例`
    : isWorstScore
    ? `Gallagher ${formatScore(disproportionality.gallagherIndex)} · 偏差最大`
    : `Gallagher ${formatScore(disproportionality.gallagherIndex)}`

  return (
    <div className="method-card">
      <header>
        <div>
          <h3>{METHOD_LABEL[method]}</h3>
          <div style={{ fontSize: 11, color: '#6b7280', marginTop: 2 }}>
            {METHOD_CATEGORY[method] === 'highest-average'
              ? '最高平均数法 · 逐席分配'
              : '最大余额法 · 配额+余数'}
          </div>
        </div>
        <span className={`tag ${tagClass}`}>{tagLabel}</span>
      </header>
      <div className="body">
        <table className="seats-table">
          <thead>
            <tr>
              <th>名单</th>
              <th>得票</th>
              <th>得票率</th>
              <th>席位</th>
              <th>席位率</th>
              <th>偏差</th>
            </tr>
          </thead>
          <tbody>
            {parties.map((p) => {
              const seats = allocById.get(p.id) ?? 0
              const voteShare = totalVotes > 0 ? (p.votes / totalVotes) * 100 : 0
              const seatShare = totalSeats > 0 ? (seats / totalSeats) * 100 : 0
              const dev = seatShare - voteShare
              const isFiltered = filteredSet.has(p.id)
              const maxSeats = Math.max(1, ...result.allocations.map((a) => a.seats))
              const barWidth = totalSeats > 0 ? (seats / totalSeats) * 100 : 0
              return (
                <tr key={p.id}>
                  <td className={isFiltered ? 'filtered' : ''}>{p.name}</td>
                  <td className={isFiltered ? 'filtered' : ''}>
                    {p.votes.toLocaleString()}
                  </td>
                  <td className={isFiltered ? 'filtered' : ''}>
                    {voteShare.toFixed(1)}%
                  </td>
                  <td className={`highlight-cell ${isFiltered ? 'filtered' : ''}`}>
                    {seats}
                    <div
                      style={{ marginTop: 4, width: 60 }}
                      title={`${seats}席`}
                    >
                      <div
                        className="seat-bar"
                        style={{
                          width: `${barWidth}%`,
                          minWidth: seats > 0 ? 6 : 0,
                          background:
                            seats >= maxSeats
                              ? 'linear-gradient(90deg,#10b981,#059669)'
                              : undefined,
                        }}
                      />
                    </div>
                  </td>
                  <td className={isFiltered ? 'filtered' : ''}>
                    {seatShare.toFixed(1)}%
                  </td>
                  <td
                    style={{
                      color:
                        Math.abs(dev) < 0.1
                          ? '#059669'
                          : dev > 0
                          ? '#dc2626'
                          : '#2563eb',
                      fontWeight: 600,
                    }}
                  >
                    {dev > 0 ? '+' : ''}
                    {dev.toFixed(1)}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>

        {result.filteredParties.length > 0 && (
          <div className="alert warning" style={{ marginBottom: 8 }}>
            因低于当选门槛被排除：
            {result.filteredParties
              .map((id) => partyById.get(id)?.name ?? id)
              .join('、')}
          </div>
        )}

        <button className="details-toggle" onClick={() => setOpen((v) => !v)}>
          <span style={{ transform: `rotate(${open ? 90 : 0}deg)` }}>▶</span>
          {open ? '收起分配过程' : '查看分配过程'}
        </button>

        {open &&
          (METHOD_CATEGORY[method] === 'highest-average' ? (
            <HighestAverageProcess
              res={result as HighestAverageResult}
              parties={parties}
            />
          ) : (
            <LargestRemainderProcess
              res={result as LargestRemainderResult}
              parties={parties}
            />
          ))}
      </div>
    </div>
  )
}

function HighestAverageProcess({
  res,
  parties,
}: {
  res: HighestAverageResult
  parties: PartyList[]
}) {
  const byId = new Map(parties.map((p) => [p.id, p]))
  return (
    <div className="process-panel">
      <div style={{ fontSize: 12, color: '#64748b', marginBottom: 6 }}>
        逐席商数表（每行列出该席次各名单当前商数，加粗为该席得主，黄色表示并列决胜）
      </div>
      <div style={{ overflowX: 'auto' }}>
        <table className="process-table">
          <thead>
            <tr>
              <th>席次</th>
              {res.rounds.length > 0 &&
                res.rounds[0].quotients.map((q) => (
                  <th key={q.partyId}>{byId.get(q.partyId)?.name ?? q.partyId}</th>
                ))}
              <th>得主</th>
              <th>除数</th>
              <th>商</th>
            </tr>
          </thead>
          <tbody>
            {res.rounds.map((rd) => (
              <tr key={rd.seatNumber}>
                <td>#{rd.seatNumber}</td>
                {rd.quotients
                  .slice()
                  .sort((a, b) => a.partyId.localeCompare(b.partyId))
                  .map((q) => {
                    const isWinner = q.partyId === rd.partyId
                    const tied =
                      rd.isTieWinner &&
                      (q.partyId === rd.partyId ||
                        (rd.tiedWith && rd.tiedWith.includes(q.partyId)))
                    return (
                      <td
                        key={q.partyId}
                        className={
                          isWinner ? 'winner' : tied ? 'tie' : undefined
                        }
                        title={
                          `除数=${q.divisor}；当前已得${q.currentSeats}席` +
                          (tied ? ' · 并列' : '')
                        }
                      >
                        {q.quotient >= 1000
                          ? q.quotient.toFixed(0)
                          : q.quotient.toFixed(2)}
                        <div style={{ fontSize: 10, color: '#94a3b8' }}>
                          ÷{q.divisor}
                        </div>
                      </td>
                    )
                  })}
                <td className="winner">
                  {byId.get(rd.partyId)?.name ?? rd.partyId}
                  {rd.isTieWinner && ' ⚖️'}
                </td>
                <td>{rd.divisorUsed}</td>
                <td>
                  {rd.quotient >= 1000
                    ? rd.quotient.toFixed(0)
                    : rd.quotient.toFixed(2)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

function LargestRemainderProcess({
  res,
  parties,
}: {
  res: LargestRemainderResult
  parties: PartyList[]
}) {
  const total = res.validTotalVotes
  return (
    <div className="process-panel">
      <div style={{ fontSize: 12, color: '#64748b', marginBottom: 8 }}>
        配额 = <b>{res.quotaValue.toFixed(4)}</b>（{res.quotaMethod.toUpperCase()}）
        &nbsp;·&nbsp; 自动席合计分配{' '}
        {res.details.reduce((s, d) => s + d.automaticSeats, 0)} 席，余{' '}
        <b>{res.remainingSeatsAfterAutomatic}</b> 席按余数补
      </div>
      <table className="process-table">
        <thead>
          <tr>
            <th>名单</th>
            <th>得票</th>
            <th>得票/配额</th>
            <th>自动席</th>
            <th>余数</th>
            <th>补席</th>
            <th>总席</th>
          </tr>
        </thead>
        <tbody>
          {res.details
            .slice()
            .sort((a, b) => {
              if (b.remainder !== a.remainder) return b.remainder - a.remainder
              return (
                (parties.find((p) => p.id === b.partyId)?.votes ?? 0) -
                (parties.find((p) => p.id === a.partyId)?.votes ?? 0)
              )
            })
            .map((d) => {
              const isFiltered = res.filteredParties.includes(d.partyId)
              const name = parties.find((p) => p.id === d.partyId)?.name ?? d.partyId
              const votes = d.votes
              const qq = res.quotaValue > 0 ? votes / res.quotaValue : 0
              return (
                <tr key={d.partyId}>
                  <td className={isFiltered ? 'filtered' : ''}>{name}</td>
                  <td className={isFiltered ? 'filtered' : ''}>
                    {votes.toLocaleString()}
                  </td>
                  <td className={isFiltered ? 'filtered' : ''}>
                    {qq.toFixed(4)}
                  </td>
                  <td className={isFiltered ? 'filtered' : ''}>
                    {d.automaticSeats}
                  </td>
                  <td
                    className={
                      d.wonAdditional
                        ? d.wonByTie
                          ? 'tie'
                          : 'winner'
                        : isFiltered
                        ? 'filtered'
                        : ''
                    }
                  >
                    {d.remainder.toFixed(4)}
                    {d.wonAdditional && ' ✓'}
                    {d.wonByTie && ' ⚖️'}
                  </td>
                  <td className="highlight-cell">{d.additionalSeats}</td>
                  <td className="highlight-cell">{d.totalSeats}</td>
                </tr>
              )
            })}
        </tbody>
      </table>
      <div className="hint" style={{ marginTop: 10 }}>
        总有效票数 {total.toLocaleString()}；余数 = (得票 / 配额) − 自动席整数部分
      </div>
    </div>
  )
}
