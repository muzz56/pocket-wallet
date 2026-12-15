import { createSlice, type PayloadAction } from '@reduxjs/toolkit'

/** App lock: 'setup' asks for a new PIN on first launch, 'locked' asks to unlock. */
export type LockStatus = 'loading' | 'setup' | 'locked' | 'unlocked'

export interface SecurityState {
  status: LockStatus
  biometricsAvailable: boolean
  biometricsEnabled: boolean
}

const initialState: SecurityState = { status: 'loading', biometricsAvailable: false, biometricsEnabled: false }

const securitySlice = createSlice({
  name: 'security',
  initialState,
  reducers: {
    securityLoaded(state, action: PayloadAction<{ hasPin: boolean; biometricsAvailable: boolean; biometricsEnabled: boolean }>) {
      state.status = action.payload.hasPin ? 'locked' : 'setup'
      state.biometricsAvailable = action.payload.biometricsAvailable
      state.biometricsEnabled = action.payload.biometricsAvailable && action.payload.biometricsEnabled
    },
    unlocked(state) {
      state.status = 'unlocked'
    },
    lock(state) {
      if (state.status === 'unlocked') state.status = 'locked'
    },
    needsSetup(state) {
      state.status = 'setup'
      state.biometricsEnabled = false
    },
    setBiometricsEnabled(state, action: PayloadAction<boolean>) {
      state.biometricsEnabled = action.payload && state.biometricsAvailable
    },
  },
})

export const { securityLoaded, unlocked, lock, needsSetup, setBiometricsEnabled } = securitySlice.actions
export default securitySlice.reducer
