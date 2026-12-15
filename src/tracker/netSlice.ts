import { createSlice, type PayloadAction } from '@reduxjs/toolkit'
import type { NetEvent } from './cg'

export interface NetState {
  status: 'ok' | 'offline' | 'limited'
  /** Last successful CoinGecko response. */
  lastOk: number | null
  retryAt: number | null
}

const initialState: NetState = { status: 'ok', lastOk: null, retryAt: null }

const netSlice = createSlice({
  name: 'net',
  initialState,
  reducers: {
    netEvent(state, action: PayloadAction<NetEvent>) {
      const e = action.payload
      if (e.kind === 'ok') {
        state.status = 'ok'
        state.lastOk = e.at
        state.retryAt = null
      } else if (e.kind === 'offline') {
        state.status = 'offline'
      } else {
        state.status = 'limited'
        state.retryAt = e.until
      }
    },
  },
})

export const { netEvent } = netSlice.actions
export default netSlice.reducer
