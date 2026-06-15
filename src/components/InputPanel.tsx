import type { ChangeEvent } from 'react'
import type { AllocationInput, MethodId, PartyList, SavedScenario } from '../lib/types'
import { BUILTIN_PARADOX_SCENARIOS } from '../lib/paradox'

interface Props {
  input: AllocationInput
  selectedMethods: MethodId[]
  onChangeInput: (patch: Partial<AllocationInput>) => void
  onChangeMethods: (m: MethodId[]) => void
  scenarios: SavedScenario[]
  onSaveScenario: (name?: string) => void
  onLoadScenario: (id: string) => void
  onDeleteScenario: (id: string) => void
  onApplyPreset: (idx: number) => void
  onExportJson: () => void
  onImportJson: (file: File) => void
}

const ALL_METHODS: MethodId[] = [
  'dhondt',
  'sainte-lague',
  'modified-sainte-lague',
  'hare',
  'droop',
]

function uidShort(): string {
  return Math.random().toString(36).slice(2, 8)
}

export default function InputPanel(props: Props) {
  const {
    input,
    selectedMethods,
    onChangeInput,
    onChangeMethods,
    scenarios,
    onSaveScenario,
    onLoadScenario,
    onDeleteScenario,
    onApplyPreset,
    onExportJson,
    onImportJson,
  } = props

  const updateParty = (id: string, patch: Partial<PartyList>) => {
    const next = input.parties.map((p) => (p.id === id ? { ...p, ...patch } : p))
    onChangeInput({ parties: next })
  }

  const addParty = () => {
    const next: PartyList[] = [
      ...input.parties,
      { id: uidShort(), name: `名单${input.parties.length + 1}`, votes: 0 },
    ]
    onChangeInput({ parties: next })
  }

  const removeParty = (id: string) => {
    if (input.parties.length <= 2) return
    onChangeInput({ parties: input.parties.filter((p) => p.id !== id) })
  }

  const toggleMethod = (m: MethodId) => {
    if (selectedMethods.includes(m)) {
      if (selectedMethods.length > 1) {
        onChangeMethods(selectedMethods.filter((x) => x !== m))
      }
    } else {
      onChangeMethods([...selectedMethods, m])
    }
  }

  const totalVotes = input.parties.reduce((s, p) => s + Math.max(0, p.votes), 0)
  const thresholdCutoff =
    input.thresholdPercent && input.thresholdPercent > 0
      ? (input.thresholdPercent / 100) * totalVotes
      : 0
  const belowThreshold = input.parties.filter((p) => p.votes < thresholdCutoff)

  return (
    <>
      <div className="card" style={{ marginBottom: 16 }}>
        <h2>🎛️ 分配参数</h2>
        <div className="form-row full">
          <label className="field">
            <span className="label-text">总席位数</span>
            <input
              type="number"
              min={0}
              value={input.totalSeats}
              onChange={(e: ChangeEvent<HTMLInputElement>) =>
                onChangeInput({ totalSeats: Math.max(0, parseInt(e.target.value) || 0) })
              }
            />
          </label>
        </div>
        <div className="form-row full">
          <label className="field">
            <span className="label-text">
              当选门槛 (%)
              {thresholdCutoff > 0 && (
                <span style={{ color: '#9ca3af', fontWeight: 400 }}>
                  {' '}
                  · 约 {thresholdCutoff.toFixed(0)} 票
                </span>
              )}
            </span>
            <input
              type="number"
              min={0}
              max={100}
              step={0.1}
              value={input.thresholdPercent ?? 0}
              onChange={(e: ChangeEvent<HTMLInputElement>) => {
                const v = parseFloat(e.target.value)
                onChangeInput({
                  thresholdPercent: isNaN(v) ? 0 : Math.max(0, Math.min(100, v)),
                })
              }}
            />
          </label>
        </div>

        {belowThreshold.length > 0 && (
          <div className="alert warning" style={{ marginTop: 10 }}>
            以下名单得票率低于门槛，将不参与分配：
            <br />
            {belowThreshold.map((p) => p.name).join('、')}
          </div>
        )}
      </div>

      <div className="card" style={{ marginBottom: 16 }}>
        <h2>🗳️ 名单与得票数</h2>
        {input.parties.map((p, i) => (
          <div className="party-row" key={p.id}>
            <input
              type="text"
              placeholder={`名单${i + 1}`}
              value={p.name}
              onChange={(e) => updateParty(p.id, { name: e.target.value })}
            />
            <input
              type="number"
              min={0}
              placeholder="得票数"
              value={p.votes}
              onChange={(e) =>
                updateParty(p.id, { votes: Math.max(0, parseInt(e.target.value) || 0) })
              }
            />
            <button
              className="btn icon danger"
              title="删除"
              onClick={() => removeParty(p.id)}
              disabled={input.parties.length <= 2}
            >
              ×
            </button>
          </div>
        ))}
        <div className="btn-row">
          <button className="btn" onClick={addParty}>
            + 添加名单
          </button>
          <span
            style={{
              marginLeft: 'auto',
              fontSize: 12,
              color: '#6b7280',
              alignSelf: 'center',
            }}
          >
            合计得票：<b style={{ color: '#111827' }}>{totalVotes.toLocaleString()}</b>
          </span>
        </div>
      </div>

      <div className="card" style={{ marginBottom: 16 }}>
        <h2>🧮 对比方法</h2>

        <div className="methods-category">最高平均数法（逐席分配）</div>
        <div className="methods-grid">
          {(['dhondt', 'sainte-lague', 'modified-sainte-lague'] as MethodId[]).map(
            (m) => {
              const checked = selectedMethods.includes(m)
              return (
                <label key={m} className={`checkbox ${checked ? 'checked' : ''}`}>
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleMethod(m)}
                  />
                  <span style={{ fontSize: 12 }}>
                    {m === 'dhondt'
                      ? "D'Hondt (1,2,3…)"
                      : m === 'sainte-lague'
                      ? '圣拉古 (1,3,5…)'
                      : '修正圣拉古 (1.4首)'}
                  </span>
                </label>
              )
            }
          )}
        </div>

        <div className="methods-category">最大余额法（配额+余数）</div>
        <div className="methods-grid">
          {(['hare', 'droop'] as MethodId[]).map((m) => {
            const checked = selectedMethods.includes(m)
            return (
              <label key={m} className={`checkbox ${checked ? 'checked' : ''}`}>
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => toggleMethod(m)}
                />
                <span style={{ fontSize: 12 }}>
                  {m === 'hare' ? '黑尔配额 (Hare)' : '德罗普配额 (Droop)'}
                </span>
              </label>
            )
          })}
        </div>

        <div className="btn-row" style={{ marginTop: 12 }}>
          <button
            className="btn"
            onClick={() => onChangeMethods([...ALL_METHODS])}
            style={{ flex: 1 }}
          >
            全选
          </button>
          <button
            className="btn"
            onClick={() => onChangeMethods(['dhondt'])}
            style={{ flex: 1 }}
          >
            仅D'Hondt
          </button>
        </div>
      </div>

      <div className="card" style={{ marginBottom: 16 }}>
        <div className="section-title">
          <h2>🧩 演示样例</h2>
        </div>
        <div className="preset-chips">
          {BUILTIN_PARADOX_SCENARIOS.map((sc, i) => (
            <span key={i} className="chip" onClick={() => onApplyPreset(i)}>
              {sc.name}
            </span>
          ))}
          <span
            className="chip"
            onClick={() => {
              const preset: AllocationInput = {
                parties: [
                  { id: uidShort(), name: 'A党', votes: 340000 },
                  { id: uidShort(), name: 'B党', votes: 280000 },
                  { id: uidShort(), name: 'C党', votes: 160000 },
                  { id: uidShort(), name: 'D党', votes: 120000 },
                  { id: uidShort(), name: 'E党', votes: 100000 },
                ],
                totalSeats: 10,
                thresholdPercent: 0,
              }
              onChangeInput(preset)
            }}
          >
            教科书样例 (5党/10席)
          </span>
          <span
            className="chip"
            onClick={() => {
              const preset: AllocationInput = {
                parties: [
                  { id: uidShort(), name: '红党', votes: 47000 },
                  { id: uidShort(), name: '蓝党', votes: 30000 },
                  { id: uidShort(), name: '绿党', votes: 16000 },
                  { id: uidShort(), name: '黄党', votes: 7000 },
                ],
                totalSeats: 20,
                thresholdPercent: 3,
              }
              onChangeInput(preset)
            }}
          >
            4党20席 (含3%门槛)
          </span>
        </div>
      </div>

      <div className="card">
        <div className="section-title">
          <h2>💾 场景</h2>
        </div>

        <div className="btn-row" style={{ marginBottom: 12 }}>
          <button
            className="btn primary"
            onClick={() => {
              const n = prompt('请命名此场景：') ?? undefined
              onSaveScenario(n)
            }}
          >
            保存当前
          </button>
          <button className="btn" onClick={onExportJson}>
            导出 JSON
          </button>
          <label className="btn" style={{ cursor: 'pointer' }}>
            导入 JSON
            <input
              type="file"
              accept="application/json,.json"
              className="hidden-file"
              onChange={(e) => {
                const f = e.target.files?.[0]
                if (f) onImportJson(f)
                e.target.value = ''
              }}
            />
          </label>
        </div>

        {scenarios.length === 0 ? (
          <div className="hint">还没有保存的场景，配置好后点「保存当前」。</div>
        ) : (
          scenarios.map((s) => (
            <div className="scenario-row" key={s.id}>
              <div>
                <div className="sc-name" onClick={() => onLoadScenario(s.id)}>
                  {s.name}
                </div>
                <div className="sc-meta">
                  {s.input.parties.length}党 · {s.input.totalSeats}席 ·{' '}
                  {new Date(s.updatedAt).toLocaleString('zh-CN', { hour12: false })}
                </div>
              </div>
              <div style={{ display: 'flex', gap: 6 }}>
                <button className="btn" onClick={() => onLoadScenario(s.id)}>
                  载入
                </button>
                <button className="btn danger" onClick={() => onDeleteScenario(s.id)}>
                  删
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </>
  )
}
