/**
 * The demo wallet's two cards, as tactile cards: crypto (bronze) and cash (graphite).
 * Both are fictional play money. Values roll when they change; masked values stay still.
 */
import { StyleSheet, Text, View } from 'react-native'
import { formatPct, formatUsd } from '@/lib/crypto'
import { formatMoney } from '@/lib/money'
import { Delta } from '@/tracker/ui'
import { font, mono, S, tabular } from '@/theme'
import { Icon } from './Icon'
import { Rolling, TactileCard } from './tactile'
import { darkScope, DemoBadge, Row } from './ui'

const INK = '#FFF6E6'
const SUB = '#E8D3A8'
const LABEL = '#F5CD82'

function Amount({ value, hidden, size = 34 }: { value: string; hidden: boolean; size?: number }) {
  const style = [styles.amount, { fontSize: size, lineHeight: Math.round(size * 1.18) }]
  return hidden ? (
    <Text style={style} accessibilityLabel="Hidden">
      ••••••
    </Text>
  ) : (
    <Rolling value={value} style={style} />
  )
}

function FlipHint({ text }: { text: string }) {
  return (
    <Row gap={4}>
      <Icon name="flip" size={14} color={SUB} />
      <Text style={styles.sub}>{text}</Text>
    </Row>
  )
}

export function CryptoCard({
  total,
  change,
  changePct,
  cash,
  rows,
  hidden,
}: {
  total: number
  change: number
  changePct: number
  cash: number
  rows: { ticker: string; value: number; change: number }[]
  hidden: boolean
}) {
  const mask = (s: string) => (hidden ? '••••' : s)
  const top = [...rows].sort((a, b) => b.value - a.value).slice(0, 3)
  return (
    <View {...darkScope}>
      <TactileCard
        skin="bronze"
        front={
          <>
            <Row style={{ justifyContent: 'space-between' }}>
              <Text style={styles.label}>Crypto portfolio</Text>
              <DemoBadge />
            </Row>
            <View style={{ gap: 6 }}>
              <Amount value={formatUsd(total)} hidden={hidden} />
              <Row gap={6}>
                <Delta v={change} pill size={13}>
                  {mask(formatUsd(change, { sign: true }))} · {formatPct(changePct)}
                </Delta>
                <Text style={styles.sub}>24h</Text>
              </Row>
            </View>
            <Row style={{ justifyContent: 'space-between' }} gap={S.sm}>
              <Text style={[styles.sub, { flexShrink: 1 }]} numberOfLines={1}>
                Cash {mask(formatUsd(cash))} · prices are simulated
              </Text>
              <FlipHint text="Coins" />
            </Row>
          </>
        }
        back={
          <>
            <Row style={{ justifyContent: 'space-between' }}>
              <Text style={styles.label}>Largest holdings</Text>
              <DemoBadge />
            </Row>
            <View style={{ gap: 6 }}>
              {top.map((r) => (
                <Row key={r.ticker} style={{ justifyContent: 'space-between' }} gap={S.sm}>
                  <Text style={styles.ticker}>{r.ticker}</Text>
                  <Row gap={S.sm}>
                    <Text style={[styles.sub, tabular]}>{mask(formatUsd(r.value))}</Text>
                    <Delta v={r.change} size={12}>
                      {formatPct(r.change)}
                    </Delta>
                  </Row>
                </Row>
              ))}
            </View>
            <Row style={{ justifyContent: 'flex-end' }}>
              <FlipHint text="Flip back" />
            </Row>
          </>
        }
      />
    </View>
  )
}

export function CashCard({ balance, card, hidden }: { balance?: number; card?: { number: string; expiry: string; holder: string }; hidden: boolean }) {
  return (
    <TactileCard
      skin="graphite"
      front={
        <>
          <Row style={{ justifyContent: 'space-between' }}>
            <Text style={styles.label}>Cash balance</Text>
            <DemoBadge />
          </Row>
          {balance === undefined ? <Text style={[styles.amount, { fontSize: 34, lineHeight: 40 }]}>—</Text> : <Amount value={formatMoney(balance)} hidden={hidden} />}
          <Row style={{ justifyContent: 'space-between' }} gap={S.sm}>
            <Text style={[styles.sub, { flexShrink: 1 }]} numberOfLines={1}>
              Spends and receives US dollars
            </Text>
            <FlipHint text="Card" />
          </Row>
        </>
      }
      back={
        <>
          <Row style={{ justifyContent: 'space-between' }}>
            <Text style={styles.label}>Pocket virtual card</Text>
            <Icon name="card" size={22} color={SUB} />
          </Row>
          <Text style={[styles.number, { fontFamily: mono }]} numberOfLines={1} adjustsFontSizeToFit>
            {card?.number ?? '•••• •••• •••• ••••'}
          </Text>
          <Row style={{ justifyContent: 'space-between' }}>
            <Text style={styles.sub}>{card?.holder}</Text>
            <Text style={styles.sub}>EXP {card?.expiry}</Text>
          </Row>
        </>
      }
    />
  )
}

const styles = StyleSheet.create({
  label: { ...font('text', 600), color: LABEL, fontSize: 13, letterSpacing: 0.2 },
  amount: { ...font('display', 700), color: INK, letterSpacing: -1, ...tabular },
  sub: { ...font('text', 500), color: SUB, fontSize: 12 },
  ticker: { ...font('text', 700), color: INK, fontSize: 14 },
  number: { color: INK, fontSize: 18, letterSpacing: 1 },
})
