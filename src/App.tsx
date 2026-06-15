import { useEffect, useMemo, useRef, useState } from 'react'
import InputPanel from './components/InputPanel'
import ResultsPanel from './components/ResultsPanel'
import type { AllocationInput, MethodId, ParadoxCase } from './lib/types'
import { runComparison } from './lib/index'
import { detectParadox, BUILTIN_PARADOX_SCENARIOS } from './lib/paradox'
import {
  deleteScenario,
  exportScenariosToJson,
  importScenariosFromJson,
  listScenarios,
  saveScenario,
} from './lib/storage'

function initialInput(): AllocationInput {
  return {
    parties: [
      { id: Math.random().toString(36).slice(2, 8), name: '红党', votes: 47000 },
      { id: Math.random().toString(36).slice(2, 8), name: '蓝党', votes: 30000 },
      { id: Math.random().toString(36).slice(2, 8), name: '绿党', votes: 16000 },
      { id: Math.random().toString(36).slice(2, 8), name: '黄党', votes: 7000 },
    ],
    totalSeats: 20,
    thresholdPercent: 3,
  }
}

const DEFAULT_METHODS: MethodId[] = [
  'dhondt',
  'sainte-lague',
  'modified-sainte-lague',
  'hare',
  'droop',
]

export default function App() {
  const [input, setInput] = useState<AllocationInput>(() => {
    try {
      const raw = sessionStorage.getItem('pr-last-input-v1')
      if (raw) return JSON.parse(raw)
    } catch {}
    return initialInput()
  })
  const [methods, setMethods] = useState<MethodId[]>(() => {
    try {
      const raw = sessionStorage.getItem('pr-last-methods-v1')
      if (raw) return JSON.parse(raw)
    } catch {}
    return DEFAULT_METHODS
  })
  const [scenarios, setScenarios] = useState(() => listScenarios())
  const [notice, setNotice] = useState<{ type: 'info' | 'danger' | 'warning'; text: string } | null>(null)
  const noticeTimer = useRef<number | null>(null)

  useEffect(() => {
    sessionStorage.setItem('pr-last-input-v1', JSON.stringify(input))
  }, [input])
  useEffect(() => {
    sessionStorage.setItem('pr-last-methods-v1', JSON.stringify(methods))
  }, [methods])

  const comparisons = useMemo(
    () => runComparison(input, methods),
    [input, methods]
  )

  const paradoxes = useMemo<Array<{ method: string; paradox: ParadoxCase }>>(() => {
    const result: Array<{ method: string; paradox: ParadoxCase }> = []
    for (const m of methods) {
      if (m === 'hare' || m === 'droop') {
        const p = detectParadox(input, m)
        if (p) result.push({ method: m === 'hare' ? '最大余额 · 黑尔配额' : '最大余额 · 德罗普配额', paradox: p })
      }
    }
    return result
  }, [input, methods])

  const showNotice = (type: 'info' | 'danger' | 'warning', text: string) => {
    setNotice({ type, text })
    if (noticeTimer.current) window.clearTimeout(noticeTimer.current)
    noticeTimer.current = window.setTimeout(() => setNotice(null), 3500)
  }

  const refreshScenarios = () => setScenarios(listScenarios())

  const handleSave = (name?: string) => {
    try {
      saveScenario(input, methods, name)
      refreshScenarios()
      showNotice('info', '已保存到浏览器本地存储')
    } catch (e) {
      showNotice('danger', '保存失败: ' + (e as Error).message)
    }
  }

  const handleLoad = (id: string) => {
    const sc = listScenarios().find((s) => s.id === id)
    if (!sc) return
    setInput(sc.input)
    setMethods(sc.selectedMethods.length > 0 ? sc.selectedMethods : DEFAULT_METHODS)
    showNotice('info', `已载入场景：${sc.name}`)
  }

  const handleDelete = (id: string) => {
    if (!confirm('确认删除此场景？')) return
    deleteScenario(id)
    refreshScenarios()
    showNotice('warning', '已删除场景')
  }

  const handleExport = () => {
    const text = exportScenariosToJson()
    const blob = new Blob([text], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `pr-scenarios-${new Date().toISOString().slice(0, 10)}.json`
    a.click()
    URL.revokeObjectURL(url)
    showNotice('info', '已导出 JSON')
  }

  const handleImport = async (file: File) => {
    try {
      const text = await file.text()
      const r = importScenariosFromJson(text)
      if (!r.ok) throw new Error(r.error || '导入失败')
      refreshScenarios()
      showNotice('info', `导入成功：${r.count} 个场景`)
    } catch (e) {
      showNotice('danger', '导入失败: ' + (e as Error).message)
    }
  }

  const handlePreset = (idx: number) => {
    const sc = BUILTIN_PARADOX_SCENARIOS[idx]
    if (!sc) return
    const newParties = sc.input.parties.map((p) => ({
      ...p,
      id: Math.random().toString(36).slice(2, 8),
    }))
    setInput({ ...sc.input, parties: newParties })
    setMethods(
      sc.methods.filter((m) =>
        ['dhondt', 'sainte-lague', 'modified-sainte-lague', 'hare', 'droop'].includes(m)
      ) as MethodId[]
    )
    showNotice('warning', '已载入悖论演示样例：注意结果面板中的 ⚠️ 提示')
  }

  const validation = useMemo(() => {
    const errors: string[] = []
    if (input.totalSeats <= 0) errors.push('总席位数需大于0')
    if (input.parties.length < 2) errors.push('至少2个名单')
    const totalV = input.parties.reduce((s, p) => s + Math.max(0, p.votes), 0)
    if (totalV <= 0) errors.push('总得票数需大于0')
    return errors
  }, [input])

  return (
    <div>
      <h1>⚖️ 比例代表制 · 议席分配方法对比器</h1>
      <div className="subtitle">
        同样的选票，用 D'Hondt / 圣拉古 / 修正圣拉古 / 黑尔配额 / 德罗普配额 五种主流方法并排算一遍，
        把逐席分配表、配额余数表、Gallagher 比例性指数和席位悖论都摆给你看。
      </div>

      {notice && (
        <div className={`alert ${notice.type}`} style={{ marginBottom: 16 }}>
          {notice.text}
        </div>
      )}

      {validation.length > 0 && (
        <div className="alert danger" style={{ marginBottom: 16 }}>
          请检查：{validation.join('；')}
        </div>
      )}

      <div className="layout">
        <div>
          <InputPanel
            input={input}
            selectedMethods={methods}
            onChangeInput={(patch) => setInput({ ...input, ...patch })}
            onChangeMethods={setMethods}
            scenarios={scenarios}
            onSaveScenario={handleSave}
            onLoadScenario={handleLoad}
            onDeleteScenario={handleDelete}
            onApplyPreset={handlePreset}
            onExportJson={handleExport}
            onImportJson={handleImport}
          />
        </div>
        <div>
          {validation.length === 0 ? (
            <ResultsPanel
              input={input}
              comparisons={comparisons}
              paradoxes={paradoxes}
            />
          ) : (
            <div className="card">
              <div style={{ textAlign: 'center', padding: 40, color: '#6b7280' }}>
                请先在左侧填好有效数据
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
