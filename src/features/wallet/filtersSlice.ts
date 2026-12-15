import { createSelector, createSlice, type PayloadAction } from '@reduxjs/toolkit'
import type { Category, Txn } from '../../mock/types'

export interface FiltersState {
  query: string
  category: Category | 'All'
}

const initialState: FiltersState = { query: '', category: 'All' }

const filtersSlice = createSlice({
  name: 'filters',
  initialState,
  reducers: {
    setQuery(state, action: PayloadAction<string>) {
      state.query = action.payload
    },
    setCategory(state, action: PayloadAction<FiltersState['category']>) {
      state.category = action.payload
    },
    clearFilters() {
      return initialState
    },
  },
})

export const { setQuery, setCategory, clearFilters } = filtersSlice.actions
export default filtersSlice.reducer

/** Memoised: filter, then group by calendar day for the list. */
export const selectVisibleGroups = createSelector(
  [(txns: Txn[] | undefined) => txns, (_: Txn[] | undefined, f: FiltersState) => f.query, (_: Txn[] | undefined, f: FiltersState) => f.category],
  (txns, query, category) => {
    const q = query.trim().toLowerCase()
    const filtered = (txns ?? []).filter(
      (t) =>
        (category === 'All' || t.category === category) &&
        (!q || t.counterparty.toLowerCase().includes(q) || t.note?.toLowerCase().includes(q) || t.category.toLowerCase().includes(q)),
    )
    const groups: { key: string; label: string; items: Txn[] }[] = []
    const today = new Date().toDateString()
    const yesterday = new Date(Date.now() - 86_400_000).toDateString()
    for (const t of filtered) {
      const d = new Date(t.createdAt)
      const key = d.toDateString()
      let g = groups[groups.length - 1]
      if (!g || g.key !== key) {
        const label =
          key === today ? 'Today' : key === yesterday ? 'Yesterday' : d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })
        g = { key, label, items: [] }
        groups.push(g)
      }
      g.items.push(t)
    }
    return { groups, count: filtered.length }
  },
)
