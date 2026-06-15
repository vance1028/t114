import type {
  AllocationInput,
  MethodComparison,
  ParadoxCase,
  PartyList,
} from '../lib/types'
import MethodCard from './MethodCard'

interface Props {
  input: AllocationInput
  comparisons: MethodComparison[]
  paradoxes: Array<{ method: string; paradox: ParadoxCase }>
}

export default function ResultsPanel({ input, comparisons, paradoxes }: Props) {
  if (comparisons.length === 0) {
    return (
      <div className="card">
        <div
          style={{
            textAlign: 'center',
            padding: 40,
            color: '#6b7280',
            fontSize: 14,
          }}
        >
          请至少选择一种分配方法，开始对比
        </div>
      </div>
    )
  }

  const partiesById = new Map<string, PartyList>()
  input.parties.forEach((p) => partiesById.set(p.id, p))

  const sorted = [...comparisons].sort(
    (a, b) => a.disproportionality.gallagherIndex - b.disproportionality.gallagherIndex
  )
  const best = sorted[0]?.method
  const worst = sorted[sorted.length - 1]?.method

  return (
    <>
      {paradoxes.length > 0 && (
        <div className="paradox-card">
          <h4>⚠️ 检测到席位悖论（阿拉巴马悖论）</h4>
          <div style={{ fontSize: 13, color: '#78350f', marginBottom: 8 }}>
            这是最大余额法的已知数学缺陷：总席位数增加，某名单席位反而减少。
          </div>
          {paradoxes.map(({ method, paradox }, i) => (
            <div key={i} style={{ marginBottom: 6 }}>
              <div style={{ fontWeight: 600, fontSize: 13, color: '#9a3412' }}>
                {method}
              </div>
              {paradox.evidence.map((ev, j) => (
                <div className="paradox-evidence" key={j}>
                  {ev.partyName}：{ev.smallerSeats}席时得 <b>{ev.seatsAtSmaller}</b> 席 →{' '}
                  {ev.largerSeats}席时反降至 <b style={{ color: '#b91c1c' }}>{ev.seatsAtLarger}</b> 席
                </div>
              ))}
              <div className="hint">{paradox.description}</div>
            </div>
          ))}
        </div>
      )}

      <div className="metric-card">
        <h2 style={{ marginTop: 0, marginBottom: 12, fontSize: 15 }}>
          📊 比例性指标对比（Gallagher 指数，越小越接近按票分配）
        </h2>
        <div className="metric-grid">
          {sorted.map((c) => (
            <div
              key={c.method}
              className={`metric-item ${c.method === best ? 'best' : ''} ${
                c.method === worst && worst !== best ? 'worst' : ''
              }`}
            >
              <div className="method-name">
                {c.method === 'dhondt'
                  ? "D'Hondt"
                  : c.method === 'sainte-lague'
                  ? '圣拉古'
                  : c.method === 'modified-sainte-lague'
                  ? '修正圣拉古'
                  : c.method === 'hare'
                  ? 'Hare 配额'
                  : 'Droop 配额'}
                {c.method === best && ' 🏆'}
              </div>
              <div className="metric-value">
                {c.disproportionality.gallagherIndex.toFixed(3)}
              </div>
              <div className="metric-label">
                {c.method === best && worst !== best
                  ? '最比例'
                  : c.method === worst && worst !== best
                  ? '偏差最大'
                  : '越小越好'}
              </div>
            </div>
          ))}
        </div>

        <div style={{ marginTop: 14 }}>
          <h3 style={{ fontSize: 13, margin: '0 0 6px', color: '#374151' }}>
            各名单「席位率 − 得票率」偏差条形图（正=占便宜，负=吃亏）
          </h3>
          <div className="deviation-list">
            {input.parties.map((party) => (
              <div key={party.id} style={{ display: 'contents' }}>
                {comparisons.map((c) => {
                  const id = `${party.id}-${c.method}`
                  const dev = c.disproportionality.deviations[party.id] ?? 0
                  const maxAbs = Math.max(
                    1,
                    ...comparisons.flatMap((cc) =>
                      input.parties.map((p) =>
                        Math.abs(cc.disproportionality.deviations[p.id] ?? 0)
                      )
                    )
                  )
                  const widthPct = (Math.abs(dev) / maxAbs) * 50
                  return (
                    <div key={id} className="deviation-row">
                      <span
                        style={{
                          fontSize: 11,
                          color: '#4b5563',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                        }}
                        title={c.method}
                      >
                        {party.name}
                      </span>
                      <div className="dev-bar">
                        {dev !== 0 && (
                          <div
                            className={`dev-bar-fill ${dev > 0 ? 'positive' : 'negative'}`}
                            style={{
                              width: `${widthPct}%`,
                              left: dev > 0 ? '50%' : `${50 - widthPct}%`,
                            }}
                          />
                        )}
                      </div>
                      <span
                        style={{
                          fontSize: 11,
                          fontWeight: 600,
                          textAlign: 'right',
                          color:
                            Math.abs(dev) < 0.1
                              ? '#059669'
                              : dev > 0
                              ? '#dc2626'
                              : '#2563eb',
                        }}
                      >
                        {dev > 0 ? '+' : ''}
                        {dev.toFixed(1)}
                      </span>
                    </div>
                  )
                })}
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="results-grid">
        {comparisons.map((c) => (
          <MethodCard
            key={c.method}
            comp={c}
            input={input}
            isBestScore={c.method === best}
            isWorstScore={c.method === worst && worst !== best}
          />
        ))}
      </div>
    </>
  )
}
