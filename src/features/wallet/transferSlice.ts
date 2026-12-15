import { createSlice, type PayloadAction } from '@reduxjs/toolkit'

/** Draft state for the send / request flow: contact → keypad → confirm. */
export type TransferStep = 'contact' | 'amount' | 'confirm'

export interface TransferState {
  mode: 'send' | 'request'
  step: TransferStep
  contactId: string | null
  /** Keypad digits as typed, read as cents: "1250" is $12.50. */
  digits: string
  note: string
}

const initialState: TransferState = { mode: 'send', step: 'contact', contactId: null, digits: '', note: '' }

const MAX_DIGITS = 7 // $99,999.99

const transferSlice = createSlice({
  name: 'transfer',
  initialState,
  reducers: {
    startTransfer(_state, action: PayloadAction<{ mode: TransferState['mode']; contactId?: string }>) {
      return {
        ...initialState,
        mode: action.payload.mode,
        contactId: action.payload.contactId ?? null,
        step: action.payload.contactId ? 'amount' : 'contact',
      }
    },
    chooseContact(state, action: PayloadAction<string>) {
      state.contactId = action.payload
      state.step = 'amount'
    },
    pressKey(state, action: PayloadAction<string>) {
      const key = action.payload
      if (key === 'back') {
        state.digits = state.digits.slice(0, -1)
      } else if (/^\d$/.test(key) && state.digits.length < MAX_DIGITS) {
        if (state.digits === '' && key === '0') return
        state.digits += key
      }
    },
    setDigits(state, action: PayloadAction<string>) {
      state.digits = action.payload.replace(/\D/g, '').replace(/^0+/, '').slice(0, MAX_DIGITS)
    },
    setNote(state, action: PayloadAction<string>) {
      state.note = action.payload.slice(0, 60)
    },
    goToStep(state, action: PayloadAction<TransferStep>) {
      state.step = action.payload
    },
    resetTransfer() {
      return initialState
    },
  },
})

export const { startTransfer, chooseContact, pressKey, setDigits, setNote, goToStep, resetTransfer } = transferSlice.actions
export default transferSlice.reducer
