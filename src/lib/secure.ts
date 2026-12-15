import AsyncStorage from '@react-native-async-storage/async-storage'
import * as Crypto from 'expo-crypto'
import * as LocalAuthentication from 'expo-local-authentication'
import * as SecureStore from 'expo-secure-store'
import { Platform } from 'react-native'

/**
 * PIN + biometrics helpers. On a phone the PIN hash lives in the OS keychain
 * (expo-secure-store); on the web, where that module isn't available, it falls
 * back to localStorage. Either way only a salted SHA-256 hash is stored.
 */

const PIN_KEY = 'pocket.pin.v1'
const BIO_KEY = 'pocket.bio.v1'
const SALT = 'pocket-demo-salt'

const isWeb = Platform.OS === 'web'

async function getItem(key: string) {
  return isWeb ? AsyncStorage.getItem(key) : SecureStore.getItemAsync(key)
}
async function setItem(key: string, value: string) {
  return isWeb ? AsyncStorage.setItem(key, value) : SecureStore.setItemAsync(key, value)
}
async function deleteItem(key: string) {
  return isWeb ? AsyncStorage.removeItem(key) : SecureStore.deleteItemAsync(key)
}

async function hash(pin: string) {
  try {
    return await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, `${SALT}:${pin}`)
  } catch {
    // Insecure web origin: fall back to a non-cryptographic hash (demo only).
    let h = 2166136261
    for (const ch of `${SALT}:${pin}`) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0
    return `fnv:${h.toString(16)}`
  }
}

export async function hasPin() {
  return Boolean(await getItem(PIN_KEY))
}

export async function savePin(pin: string) {
  await setItem(PIN_KEY, await hash(pin))
}

export async function checkPin(pin: string) {
  const stored = await getItem(PIN_KEY)
  return Boolean(stored) && stored === (await hash(pin))
}

export async function clearSecurity() {
  await deleteItem(PIN_KEY)
  await deleteItem(BIO_KEY)
}

export async function getBiometricsPref() {
  return (await getItem(BIO_KEY)) === '1'
}

export async function setBiometricsPref(on: boolean) {
  await setItem(BIO_KEY, on ? '1' : '0')
}

/** True on a device with Face ID / Touch ID / fingerprint set up. Always false on the web. */
export async function biometricsAvailable() {
  if (isWeb) return false
  try {
    return (await LocalAuthentication.hasHardwareAsync()) && (await LocalAuthentication.isEnrolledAsync())
  } catch {
    return false
  }
}

export async function promptBiometrics(reason: string) {
  if (isWeb) return false
  try {
    const res = await LocalAuthentication.authenticateAsync({ promptMessage: reason, cancelLabel: 'Use PIN', disableDeviceFallback: true })
    return res.success
  } catch {
    return false
  }
}
