import { cryptoRoutes, type ServerCtx } from './cryptoRoutes'
import { fiatRoutes } from './fiatRoutes'

export { ALL_TAGS, hydrateDb, resetDb, subscribe, type ServerNotice, type Tag } from './server'
export { startCustomerSimulation, type RequestMoneyArgs, type SendMoneyArgs } from './fiatRoutes'
export { networkFee, type QuoteArgs, type SendCryptoArgs, type ServerCtx } from './cryptoRoutes'

/** Every "endpoint" the mock baseQuery can call. Handlers get (body, ctx). */
export const routes = { ...fiatRoutes, ...cryptoRoutes } as Record<string, (body: never, ctx: ServerCtx) => unknown> &
  typeof fiatRoutes &
  typeof cryptoRoutes

export type RouteName = keyof typeof fiatRoutes | keyof typeof cryptoRoutes
