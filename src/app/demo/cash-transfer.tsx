import * as Haptics from 'expo-haptics'
import { router, useLocalSearchParams } from 'expo-router'
import { useEffect, useState } from 'react'
import { Platform, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native'
import { Keypad } from '@/components/Keypad'
import { SentBurst } from '@/components/tactile'
import { Avatar, Btn, Card, Pressy, ScreenHeader, Segmented, Txt } from '@/components/ui'
import { digitsToCents, formatMoney } from '@/lib/money'
import type { ApiError } from '@/mock/types'
import { chooseContact, goToStep, pressKey, resetTransfer, setNote, startTransfer } from '@/features/wallet/transferSlice'
import { useGetContactsQuery, useGetWalletQuery, useRequestMoneyMutation, useSendMoneyMutation } from '@/services/api'
import { useAppDispatch, useAppSelector } from '@/store/hooks'
import { C, R, S, T, tabular } from '@/theme'

/** Fiat send / request: contact → keypad → confirm. Paying the café here shows up on its dashboard. */
export default function CashTransfer() {
  const params = useLocalSearchParams<{ mode?: string; contact?: string }>()
  const dispatch = useAppDispatch()
  const t = useAppSelector((s) => s.transfer)
  const { data: contacts } = useGetContactsQuery()
  const { data: wallet } = useGetWalletQuery()
  const [sendMoney, { isLoading: sending }] = useSendMoneyMutation()
  const [requestMoney, { isLoading: requesting }] = useRequestMoneyMutation()
  const [query, setQuery] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState<{ mode: 'send' | 'request'; name: string; cents: number; note: string } | null>(null)

  useEffect(() => {
    dispatch(startTransfer({ mode: params.mode === 'request' ? 'request' : 'send', contactId: params.contact }))
    return () => {
      dispatch(resetTransfer())
    }
  }, [dispatch, params.mode, params.contact])

  const contact = contacts?.find((c) => c.id === t.contactId)
  const cents = digitsToCents(t.digits)
  const over = t.mode === 'send' && !!wallet && cents > wallet.balance
  const list = (contacts ?? []).filter((c) => (t.mode === 'request' ? c.kind === 'person' : true) && (c.name + c.handle).toLowerCase().includes(query.toLowerCase()))

  async function submit() {
    if (!contact) return
    setError(null)
    try {
      if (t.mode === 'send') await sendMoney({ contactId: contact.id, amount: cents, note: t.note || undefined, channel: 'p2p', counterparty: contact.name }).unwrap()
      else await requestMoney({ contactId: contact.id, amount: cents, note: t.note || undefined }).unwrap()
      if (Platform.OS !== 'web') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined)
      setDone({ mode: t.mode, name: contact.name, cents, note: t.note })
    } catch (e) {
      setError((e as ApiError).message ?? 'Something went wrong')
    }
  }

  if (done)
    return (
      <View style={{ flex: 1, backgroundColor: C.app }}>
        <ScreenHeader title={done.mode === 'send' ? 'Sent' : 'Requested'} />
        <ScrollView contentContainerStyle={{ paddingHorizontal: S.lg, paddingTop: S.xl, paddingBottom: S.xl, gap: S.xl }}>
          <SentBurst
            amount={formatMoney(done.cents)}
            title={done.mode === 'send' ? `Sent to ${done.name}` : `Request sent to ${done.name}`}
            sub={done.mode === 'send' ? (done.note ? `“${done.note}”` : 'Play money, delivered instantly.') : 'They pay it automatically in a few seconds.'}
          />
          <Btn label="Done" onPress={() => router.back()} />
        </ScrollView>
      </View>
    )

  const back = t.step === 'contact' ? undefined : () => dispatch(goToStep(t.step === 'confirm' ? 'amount' : 'contact'))

  return (
    <View style={{ flex: 1, backgroundColor: C.app }}>
      <ScreenHeader title={t.mode === 'send' ? 'Send cash' : 'Request cash'} onBack={back} />
      <ScrollView contentContainerStyle={{ paddingHorizontal: S.lg, paddingBottom: S.xl, gap: S.md }} keyboardShouldPersistTaps="handled">
        {t.step === 'contact' && (
          <>
            <Segmented
              label="Send or request"
              value={t.mode}
              onChange={(mode) => dispatch(startTransfer({ mode }))}
              options={[
                { value: 'send', label: 'Send' },
                { value: 'request', label: 'Request' },
              ]}
            />
            <TextInput value={query} onChangeText={setQuery} placeholder="Search people and places" placeholderTextColor={C.subtle} accessibilityLabel="Search contacts" style={styles.input} />
            <Card style={{ paddingVertical: S.sm }}>
              {list.map((c) => (
                <Pressy key={c.id} onPress={() => dispatch(chooseContact(c.id))} accessibilityRole="button" accessibilityLabel={`${c.name}, ${c.handle}`} style={styles.contact}>
                  <Avatar name={c.name} hue={c.hue} size={38} />
                  <View style={{ flex: 1 }}>
                    <Text style={T.body}>{c.name}</Text>
                    <Text style={T.small}>
                      {c.handle}
                      {c.kind === 'business' ? ' · business' : ''}
                    </Text>
                  </View>
                </Pressy>
              ))}
            </Card>
          </>
        )}

        {t.step === 'amount' && contact && (
          <>
            <View style={{ alignItems: 'center', gap: S.xs, paddingVertical: S.sm }}>
              <Avatar name={contact.name} hue={contact.hue} size={44} />
              <Text style={T.small}>
                {t.mode === 'send' ? 'To' : 'From'} {contact.name}
              </Text>
              <Text style={[styles.amount, tabular, over && { color: C.down }]} aria-live="polite">
                {formatMoney(cents)}
              </Text>
              {wallet && t.mode === 'send' && <Text style={[T.tiny, tabular]}>Balance {formatMoney(wallet.balance)}</Text>}
            </View>
            <Keypad onKey={(k) => dispatch(pressKey(k))} />
            <TextInput value={t.note} onChangeText={(v) => dispatch(setNote(v))} placeholder="Add a note (optional)" placeholderTextColor={C.subtle} accessibilityLabel="Note" style={styles.input} />
            <Btn label={over ? 'Not enough cash' : 'Continue'} onPress={() => dispatch(goToStep('confirm'))} disabled={cents <= 0 || over} />
          </>
        )}

        {t.step === 'confirm' && contact && (
          <>
            <Card style={{ alignItems: 'center', gap: S.sm }}>
              <Avatar name={contact.name} hue={contact.hue} size={52} />
              <Text style={T.small}>{t.mode === 'send' ? `Send to ${contact.name}` : `Request from ${contact.name}`}</Text>
              <Text style={[T.hero, tabular]}>{formatMoney(cents)}</Text>
              {t.note ? <Text style={T.small}>“{t.note}”</Text> : null}
            </Card>
            {error && (
              <View style={styles.error} accessibilityRole="alert">
                <Text style={{ color: C.down, fontSize: 13 }}>{error}</Text>
              </View>
            )}
            <Btn label={t.mode === 'send' ? `Send ${formatMoney(cents)}` : `Request ${formatMoney(cents)}`} icon={t.mode === 'send' ? 'send' : 'request'} busy={sending || requesting} onPress={submit} />
            <Txt variant="tiny">Demo money between fictional people. Requests get paid automatically after a few seconds.</Txt>
          </>
        )}
      </ScrollView>
    </View>
  )
}

const styles = StyleSheet.create({
  input: { color: C.text, fontSize: 15, backgroundColor: C.surface, borderWidth: 1, borderColor: C.lineStrong, borderRadius: R.md, paddingHorizontal: S.md, paddingVertical: 12 },
  contact: { flexDirection: 'row', alignItems: 'center', gap: S.md, paddingVertical: 9 },
  amount: { color: C.text, fontSize: 40, fontWeight: '700' },
  error: { backgroundColor: C.downSoft, borderRadius: R.md, padding: S.md },
})
