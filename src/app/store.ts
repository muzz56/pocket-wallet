import { combineReducers, configureStore, createListenerMiddleware, isAnyOf } from '@reduxjs/toolkit'
import { setupListeners } from '@reduxjs/toolkit/query'
import { api } from '../services/api'
import uiReducer, { pushToast, resetUi, selectPersistedUi, UI_STORAGE_KEY } from '../features/ui/uiSlice'
import transferReducer, { resetTransfer } from '../features/wallet/transferSlice'
import filtersReducer, { clearFilters } from '../features/wallet/filtersSlice'
import { adoptExternalChange, resetDb, startCustomerSimulation, STORAGE_KEY, subscribe } from '../mock/db'
import { formatMoney } from '../lib/money'

const rootReducer = combineReducers({
  ui: uiReducer,
  transfer: transferReducer,
  filters: filtersReducer,
  [api.reducerPath]: api.reducer,
})

/* ------------------------------------------------ side effects as listeners */

const listener = createListenerMiddleware()

listener.startListening({
  matcher: api.endpoints.sendMoney.matchFulfilled,
  effect: (action, { dispatch }) => {
    const { counterparty, amount } = action.meta.arg.originalArgs
    dispatch(pushToast({ tone: 'success', text: `Sent ${formatMoney(amount)} to ${counterparty}` }))
  },
})

listener.startListening({
  matcher: api.endpoints.requestMoney.matchFulfilled,
  effect: (action, { dispatch }) => {
    dispatch(pushToast({ tone: 'info', text: `Requested ${formatMoney(action.payload.amount)} from ${action.payload.counterparty}` }))
  },
})

listener.startListening({
  matcher: api.endpoints.refundPayment.matchFulfilled,
  effect: (action, { dispatch }) => {
    dispatch(pushToast({ tone: 'success', text: `Refunded ${formatMoney(action.payload.amount)} to ${action.payload.customer}` }))
  },
})

listener.startListening({
  matcher: api.endpoints.createPayout.matchFulfilled,
  effect: (action, { dispatch }) => {
    dispatch(pushToast({ tone: 'success', text: `Instant payout of ${formatMoney(action.payload.amount)} on its way` }))
  },
})

listener.startListening({
  matcher: api.endpoints.topUp.matchFulfilled,
  effect: (action, { dispatch }) => {
    dispatch(pushToast({ tone: 'success', text: `Added ${formatMoney(action.payload.txn.amount)} demo money` }))
  },
})

/** Every failed write rolls back (see onQueryStarted) and says why. */
listener.startListening({
  matcher: isAnyOf(
    api.endpoints.sendMoney.matchRejected,
    api.endpoints.requestMoney.matchRejected,
    api.endpoints.refundPayment.matchRejected,
    api.endpoints.createPayout.matchRejected,
    api.endpoints.topUp.matchRejected,
  ),
  effect: (action, { dispatch }) => {
    const payload = (action as { payload?: { message?: string } }).payload
    const optimistic =
      api.endpoints.sendMoney.matchRejected(action) || api.endpoints.refundPayment.matchRejected(action) ? ' Changes rolled back.' : ''
    dispatch(pushToast({ tone: 'error', text: `${payload?.message ?? 'Request failed.'}${optimistic}` }))
  },
})

/* -------------------------------------------------------------------- store */

export const store = configureStore({
  reducer: rootReducer,
  middleware: (getDefault) => getDefault().prepend(listener.middleware).concat(api.middleware),
})

setupListeners(store.dispatch)

// The mock server says which tags changed; RTK Query refetches what is on screen.
subscribe((tags, notice) => {
  store.dispatch(api.util.invalidateTags(tags))
  if (notice) store.dispatch(pushToast(notice))
})

// Walk-in café customers, so the business feed moves on its own.
startCustomerSimulation(() => store.getState().ui.liveCustomers)

// Open the demo in two tabs: a send in one shows up in the other.
window.addEventListener('storage', (e) => {
  if (e.key === STORAGE_KEY) adoptExternalChange(e.newValue)
})

// Persist UI preferences (server state persists inside the mock server).
let lastUi = ''
store.subscribe(() => {
  const next = JSON.stringify(selectPersistedUi(store.getState().ui))
  if (next !== lastUi) {
    lastUi = next
    try {
      localStorage.setItem(UI_STORAGE_KEY, next)
    } catch {
      // Ignore: preferences just won't survive a reload.
    }
  }
})

export function resetDemo() {
  store.dispatch(resetUi())
  store.dispatch(resetTransfer())
  store.dispatch(clearFilters())
  resetDb()
  store.dispatch(pushToast({ tone: 'info', text: 'Demo reset: fresh fictional data loaded' }))
}

export type RootState = ReturnType<typeof store.getState>
export type AppDispatch = typeof store.dispatch
