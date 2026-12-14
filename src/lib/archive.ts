export function columnCount(width: number) {
  return width >= 1360 ? 4 : width >= 1024 ? 3 : width >= 640 ? 2 : 1
}

export function distributeColumns<T>(items: readonly T[], count: number) {
  const columns = Array.from({length: Math.min(items.length, count)}, (): T[] => [])
  items.forEach((item, index) => columns[index % columns.length].push(item))
  return columns
}

export const parseRoute = (hash: string) =>
  /^#\/specimen\/([a-z0-9][a-z0-9-]{0,63})$/.exec(hash)?.[1]

export const togglePreview = (active: string | undefined, id: string) =>
  active === id ? undefined : id

export function suggestSlug(title: string, index: string) {
  const words = title.normalize('NFKD').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
  const code = Array.from(title.trim()).slice(0, 6).map(c => c.codePointAt(0)!.toString(36)).join('')
  return [index.replace(/[^0-9]/g, '').slice(0, 8), words || 'item-' + code]
    .filter(Boolean).join('-').slice(0, 64).replace(/-+$/, '')
}

export const emptyQuery = { draftQuery: '', submittedQuery: '' }
type SearchAction = { type: 'input'; value: string } | { type: 'clear' } |
  { type: 'submit'; composing?: boolean }

export function searchReducer(state: typeof emptyQuery, action: SearchAction) {
  if (action.type === 'input') return { ...state, draftQuery: action.value }
  if (action.type === 'clear') return emptyQuery
  return action.composing ? state : { ...state, submittedQuery: state.draftQuery }
}

export function summary(prompt: string, notes: string) {
  function clean(text: string) {
    return text.replace(/^```.*$/gm, '').replace(/^\s*(?:#{1,6}|>|[-*+]|\d+\.)\s+/gm, '')
      .replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/<\/?[a-z][^>]*>/gi, '')
      .replace(/\*\*|__|~~|`/g, '').replace(/\s+/g, ' ').trim()
  }
  return clean(prompt) || clean(notes)
}
