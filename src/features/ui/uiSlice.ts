import { createSlice, type PayloadAction } from '@reduxjs/toolkit'

export interface Toast {
  id: number
  tone: 'success' | 'error' | 'info'
  text: string
}

export interface UiPrefs {
  hideBalance: boolean
  flakyNetwork: boolean
  liveCustomers: boolean
  priceAlerts: boolean
}

export interface UiState extends UiPrefs {
  /** True while the wallet demo is on screen; demo toasts and alerts only show then. */
  demoActive: boolean
  toasts: Toast[]
  /** Address picked up by the camera scanner, read by the send screen. */
  scannedAddress: string | null
}

export const UI_STORAGE_KEY = 'pocket.ui.v2'

export const defaultPrefs: UiPrefs = { hideBalance: false, flakyNetwork: false, liveCustomers: true, priceAlerts: true }

export function selectPrefs(s: UiState): UiPrefs {
  return { hideBalance: s.hideBalance, flakyNetwork: s.flakyNetwork, liveCustomers: s.liveCustomers, priceAlerts: s.priceAlerts }
}

let toastId = 0

const uiSlice = createSlice({
  name: 'ui',
  initialState: (): UiState => ({ ...defaultPrefs, toasts: [], scannedAddress: null, demoActive: false }),
  reducers: {
    prefsLoaded(state, action: PayloadAction<Partial<UiPrefs>>) {
      Object.assign(state, action.payload)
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
    setPriceAlerts(state, action: PayloadAction<boolean>) {
      state.priceAlerts = action.payload
    },
    setScannedAddress(state, action: PayloadAction<string | null>) {
      state.scannedAddress = action.payload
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
    setDemoActive(state, action: PayloadAction<boolean>) {
      state.demoActive = action.payload
    },
    resetUi(state) {
      return { ...defaultPrefs, toasts: [], scannedAddress: null, demoActive: state.demoActive }
    },
  },
})

export const {
  prefsLoaded,
  toggleHideBalance,
  setFlakyNetwork,
  setLiveCustomers,
  setPriceAlerts,
  setScannedAddress,
  pushToast,
  dismissToast,
  setDemoActive,
  resetUi,
} = uiSlice.actions
export default uiSlice.reducer
