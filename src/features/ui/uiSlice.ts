import { createSlice, type PayloadAction } from '@reduxjs/toolkit'

export type View = 'wallet' | 'business'
export type Sheet = null | 'send' | 'request' | 'qr' | 'topup'

export interface Toast {
  id: number
  tone: 'success' | 'error' | 'info'
  text: string
}

export interface UiState {
  view: View
  sheet: Sheet
  hideBalance: boolean
  flakyNetwork: boolean
  liveCustomers: boolean
  toasts: Toast[]
}

export const UI_STORAGE_KEY = 'pocket.ui.v1'
type PersistedUi = Pick<UiState, 'view' | 'hideBalance' | 'flakyNetwork' | 'liveCustomers'>

function loadPersisted(): Partial<PersistedUi> {
  try {
    return JSON.parse(localStorage.getItem(UI_STORAGE_KEY) ?? '{}') as Partial<PersistedUi>
  } catch {
    return {}
  }
}

export function selectPersistedUi(s: UiState): PersistedUi {
  return { view: s.view, hideBalance: s.hideBalance, flakyNetwork: s.flakyNetwork, liveCustomers: s.liveCustomers }
}

const defaults: UiState = {
  view: 'wallet',
  sheet: null,
  hideBalance: false,
  flakyNetwork: false,
  liveCustomers: true,
  toasts: [],
}

let toastId = 0

const uiSlice = createSlice({
  name: 'ui',
  initialState: (): UiState => ({ ...defaults, ...loadPersisted(), sheet: null, toasts: [] }),
  reducers: {
    setView(state, action: PayloadAction<View>) {
      state.view = action.payload
    },
    openSheet(state, action: PayloadAction<Exclude<Sheet, null>>) {
      state.sheet = action.payload
    },
    closeSheet(state) {
      state.sheet = null
    },
    toggleHideBalance(state) {
      state.hideBalance = !state.hideBalance
    },
    setFlakyNetwork(state, action: PayloadAction<boolean>) {
      state.flakyNetwork = action.payload
    },
    setLiveCustomers(state, action: PayloadAction<boolean>) {
      state.liveCustomers = action.payload
    },
    pushToast: {
      reducer(state, action: PayloadAction<Toast>) {
        state.toasts = [...state.toasts.slice(-2), action.payload]
      },
      prepare(toast: Omit<Toast, 'id'>) {
        return { payload: { ...toast, id: ++toastId } }
      },
    },
    dismissToast(state, action: PayloadAction<number>) {
      state.toasts = state.toasts.filter((t) => t.id !== action.payload)
    },
    resetUi() {
      return { ...defaults }
    },
  },
})

export const {
  setView,
  openSheet,
  closeSheet,
  toggleHideBalance,
  setFlakyNetwork,
  setLiveCustomers,
  pushToast,
  dismissToast,
  resetUi,
} = uiSlice.actions
export default uiSlice.reducer
