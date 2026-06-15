import type { SavedScenario, AllocationInput, MethodId } from './types'

const STORAGE_KEY = 'pr-scenarios-v1'
const ACTIVE_KEY = 'pr-active-scenario-v1'

function uid(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8)
}

export function listScenarios(): SavedScenario[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return parsed
  } catch {
    return []
  }
}

export function saveScenario(
  input: AllocationInput,
  selectedMethods: MethodId[],
  name?: string
): SavedScenario {
  const now = Date.now()
  const sc: SavedScenario = {
    id: uid(),
    name: name?.trim() || `场景 ${new Date(now).toLocaleString('zh-CN', { hour12: false })}`,
    createdAt: now,
    updatedAt: now,
    input: JSON.parse(JSON.stringify(input)),
    selectedMethods: [...selectedMethods],
  }
  const all = listScenarios()
  all.unshift(sc)
  localStorage.setItem(STORAGE_KEY, JSON.stringify(all))
  return sc
}

export function updateScenario(id: string, patch: Partial<SavedScenario>): SavedScenario | null {
  const all = listScenarios()
  const idx = all.findIndex((s) => s.id === id)
  if (idx === -1) return null
  const merged: SavedScenario = {
    ...all[idx],
    ...patch,
    id,
    updatedAt: Date.now(),
  }
  all[idx] = merged
  localStorage.setItem(STORAGE_KEY, JSON.stringify(all))
  return merged
}

export function deleteScenario(id: string): void {
  const all = listScenarios().filter((s) => s.id !== id)
  localStorage.setItem(STORAGE_KEY, JSON.stringify(all))
  if (getActiveId() === id) localStorage.removeItem(ACTIVE_KEY)
}

export function getActiveId(): string | null {
  return localStorage.getItem(ACTIVE_KEY)
}

export function setActiveId(id: string | null): void {
  if (id === null) localStorage.removeItem(ACTIVE_KEY)
  else localStorage.setItem(ACTIVE_KEY, id)
}

export function exportScenariosToJson(scenarios?: SavedScenario[]): string {
  const data = scenarios ?? listScenarios()
  return JSON.stringify(
    { exportedAt: new Date().toISOString(), version: 1, scenarios: data },
    null,
    2
  )
}

export function importScenariosFromJson(text: string): { ok: boolean; count: number; error?: string } {
  try {
    const parsed = JSON.parse(text)
    const incoming: SavedScenario[] =
      parsed && Array.isArray(parsed.scenarios) ? parsed.scenarios : Array.isArray(parsed) ? parsed : []
    const existing = listScenarios()
    const byId = new Map(existing.map((s) => [s.id, s]))
    for (const s of incoming) {
      if (s && s.id && s.input && s.selectedMethods) {
        const id = byId.has(s.id) ? s.id + '-' + uid().slice(0, 4) : s.id
        const sc: SavedScenario = {
          id,
          name: s.name || '导入场景',
          createdAt: s.createdAt || Date.now(),
          updatedAt: s.updatedAt || Date.now(),
          input: s.input,
          selectedMethods: s.selectedMethods,
        }
        byId.set(sc.id, sc)
      }
    }
    const merged = [...byId.values()]
    localStorage.setItem(STORAGE_KEY, JSON.stringify(merged))
    return { ok: true, count: incoming.length }
  } catch (e) {
    return { ok: false, count: 0, error: (e as Error).message }
  }
}
