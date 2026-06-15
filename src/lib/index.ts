import type {
  AllocationInput,
  AllocationResult,
  MethodComparison,
  MethodId,
} from './types'
import { computeHighestAverage } from './highestAverage'
import { computeLargestRemainder } from './largestRemainder'
import { computeGallagher } from './disproportionality'

export const METHOD_LABEL: Record<MethodId, string> = {
  dhondt: "D'Hondt 法（除数 1,2,3,…）",
  'sainte-lague': '圣拉古法（除数 1,3,5,…）',
  'modified-sainte-lague': '修正圣拉古（首除数 1.4）',
  hare: '最大余额 · 黑尔配额（Hare）',
  droop: '最大余额 · 德罗普配额（Droop）',
}

export const METHOD_CATEGORY: Record<MethodId, 'highest-average' | 'largest-remainder'> = {
  dhondt: 'highest-average',
  'sainte-lague': 'highest-average',
  'modified-sainte-lague': 'highest-average',
  hare: 'largest-remainder',
  droop: 'largest-remainder',
}

export function runMethod(input: AllocationInput, method: MethodId): AllocationResult {
  switch (method) {
    case 'dhondt':
    case 'sainte-lague':
    case 'modified-sainte-lague':
      return computeHighestAverage(input, method)
    case 'hare':
    case 'droop':
      return computeLargestRemainder(input, method)
  }
}

export function runComparison(
  input: AllocationInput,
  methods: MethodId[]
): MethodComparison[] {
  return methods.map((m) => {
    const result = runMethod(input, m)
    return {
      method: m,
      result,
      disproportionality: computeGallagher(input, result.allocations),
    }
  })
}
