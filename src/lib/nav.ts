import { router } from 'expo-router'

/** Leave the wallet demo and go back to the real tracker. */
export function exitDemo() {
  if (router.canDismiss()) router.dismissAll()
  router.replace('/')
}
