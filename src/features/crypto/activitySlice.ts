import { createSelector, createSlice, type PayloadAction } from '@reduxjs/toolkit'
import type { AssetSymbol, CryptoTx, CryptoTxStatus, CryptoTxType } from '@/mock/types'

/** Filters for the crypto activity list. */
export interface ActivityState {
  type: CryptoTxType | 'all'
  status: CryptoTxStatus | 'all'
  asset: AssetSymbol | 'all'
}

const initialState: ActivityState = { type: 'all', status: 'all', asset: 'all' }

const activitySlice = createSlice({
  name: 'activity',
  initialState,
  reducers: {
    setTypeFilter(state, action: PayloadAction<ActivityState['type']>) {
      state.type = action.payload
    },
    setStatusFilter(state, action: PayloadAction<ActivityState['status']>) {
      state.status = action.payload
    },
    setAssetFilter(state, action: PayloadAction<ActivityState['asset']>) {
      state.asset = action.payload
    },
    clearActivityFilters() {
      return initialState
    },
  },
})

export const { setTypeFilter, setStatusFilter, setAssetFilter, clearActivityFilters } = activitySlice.actions
export default activitySlice.reducer

export function txTouches(tx: CryptoTx, asset: AssetSymbol) {
  return tx.fromAsset === asset || tx.toAsset === asset
}

export const selectFilteredTxs = createSelector(
  [(txs: CryptoTx[] | undefined) => txs, (_: CryptoTx[] | undefined, f: ActivityState) => f],
  (txs, f) =>
    (txs ?? []).filter(
      (t) => (f.type === 'all' || t.type === f.type) && (f.status === 'all' || t.status === f.status) && (f.asset === 'all' || txTouches(t, f.asset)),
    ),
)
