import * as Clipboard from 'expo-clipboard'
import { useLocalSearchParams } from 'expo-router'
import { useState } from 'react'
import { Platform, ScrollView, Share, StyleSheet, Text, View } from 'react-native'
import QRCode from 'react-native-qrcode-svg'
import { Btn, Chip, Row, ScreenHeader, Txt } from '@/components/ui'
import { groupedAddress } from '@/lib/crypto'
import { COIN, COINS } from '@/mock/market'
import type { AssetSymbol } from '@/mock/types'
import { pushToast } from '@/features/ui/uiSlice'
import { useGetHoldingsQuery, useSimulateDepositMutation } from '@/services/api'
import { useAppDispatch } from '@/store/hooks'
import { C, mono, R, S, T } from '@/theme'

export default function Receive() {
  const params = useLocalSearchParams<{ asset?: string }>()
  const dispatch = useAppDispatch()
  const [asset, setAsset] = useState<AssetSymbol>(typeof params.asset === 'string' && params.asset in COIN ? (params.asset as AssetSymbol) : 'NVA')
  const { data: h } = useGetHoldingsQuery()
  const [deposit, { isLoading }] = useSimulateDepositMutation()
  const address = h?.address ?? ''

  async function copy() {
    await Clipboard.setStringAsync(address)
    dispatch(pushToast({ tone: 'success', text: 'Address copied' }))
  }

  async function share() {
    const message = `My Pocket demo address (fictional, ${COIN[asset].ticker}): ${address}`
    try {
      if (Platform.OS === 'web' && !(typeof navigator !== 'undefined' && 'share' in navigator)) return copy()
      await Share.share({ message })
    } catch {
      copy()
    }
  }

  return (
    <View style={{ flex: 1, backgroundColor: C.app }}>
      <ScreenHeader title={`Receive ${COIN[asset].ticker}`} />
      <ScrollView contentContainerStyle={{ paddingHorizontal: S.lg, paddingBottom: S.xl, gap: S.lg }}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: S.sm }}>
          {COINS.map((c) => (
            <Chip key={c.symbol} small label={c.ticker} color={c.color} selected={asset === c.symbol} onPress={() => setAsset(c.symbol)} />
          ))}
        </ScrollView>
        <View style={styles.qrCard}>
          {address ? (
            <View accessibilityRole="image" accessibilityLabel={`QR code for your address ${address}`}>
              <QRCode value={`pocket:${address}`} size={196} color="#0B1510" backgroundColor="#ffffff" />
            </View>
          ) : (
            <View style={{ width: 196, height: 196 }} />
          )}
          <Text style={[T.small, { color: '#4F5E57', marginTop: S.md }]}>Your {COIN[asset].name} address</Text>
          <Text style={styles.address} selectable>
            {groupedAddress(address)}
          </Text>
        </View>
        <Row gap={S.sm}>
          <Btn label="Copy" icon="copy" variant="secondary" onPress={copy} style={{ flex: 1 }} />
          <Btn label="Share" icon="share" variant="secondary" onPress={share} style={{ flex: 1 }} />
        </Row>
        <Txt variant="small">One address works for every Pocket coin. Only send fictional demo coins here.</Txt>
        <Btn label={`Simulate an incoming ${COIN[asset].ticker} payment`} icon="request" variant="ghost" busy={isLoading} onPress={() => deposit({ asset })} />
      </ScrollView>
    </View>
  )
}

const styles = StyleSheet.create({
  qrCard: { backgroundColor: '#fff', borderRadius: R.xl, padding: S.xl, alignItems: 'center' },
  address: { color: '#0B1510', fontFamily: mono, fontSize: 14, lineHeight: 21, textAlign: 'center', marginTop: 4, maxWidth: 260 },
})
