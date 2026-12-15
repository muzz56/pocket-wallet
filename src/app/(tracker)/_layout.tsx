import { router } from 'expo-router'
import { TabList, TabSlot, TabTrigger, Tabs, type TabListProps, type TabTriggerSlotProps } from 'expo-router/ui'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Icon, type IconName } from '@/components/Icon'
import { useAppSelector, useIsWideWeb } from '@/store/hooks'
import { Attribution, TrackerLogo } from '@/tracker/ui'
import { C, R, S, T } from '@/theme'

/**
 * The real portfolio tracker. Bottom tabs on phones and narrow screens, a
 * sidebar on wide web screens. The wallet demo lives at /demo, outside these tabs.
 */
export default function TrackerLayout() {
  const wide = useIsWideWeb()
  const alertCount = useAppSelector((s) => s.portfolio.alerts.filter((a) => a.triggeredAt).length)
  const triggers = (
    <>
      <TabTrigger name="index" href="/" asChild>
        <TabButton icon="wallet" label="Portfolio" wide={wide} />
      </TabTrigger>
      <TabTrigger name="markets" href="/markets" asChild>
        <TabButton icon="activity" label="Markets" wide={wide} />
      </TabTrigger>
      <TabTrigger name="alerts" href="/alerts" asChild>
        <TabButton icon="bell" label="Alerts" wide={wide} badge={alertCount} />
      </TabTrigger>
      <TabTrigger name="settings" href="/settings" asChild>
        <TabButton icon="settings" label="Settings" wide={wide} />
      </TabTrigger>
    </>
  )
  return (
    <Tabs style={{ flex: 1, flexDirection: wide ? 'row' : 'column' }}>
      {wide ? (
        <TabList asChild>
          <Sidebar>{triggers}</Sidebar>
        </TabList>
      ) : null}
      <TabSlot style={{ flex: 1 }} />
      {!wide ? (
        <TabList asChild>
          <BottomBar>{triggers}</BottomBar>
        </TabList>
      ) : null}
    </Tabs>
  )
}

function BottomBar({ children, ...props }: TabListProps) {
  const insets = useSafeAreaInsets()
  return (
    <View {...props} style={[styles.bar, { paddingBottom: Math.max(insets.bottom, 8) }]} accessibilityRole="tablist">
      {children}
      <Pressable onPress={() => router.push('/demo')} style={styles.btn} accessibilityRole="link" accessibilityLabel="Demo: simulated wallet and merchant">
        <View style={[styles.pill, styles.demoPill]}>
          <Icon name="store" size={20} color="#fcd34d" />
        </View>
        <Text style={[styles.label, { color: '#fcd34d' }]}>Demo</Text>
      </Pressable>
    </View>
  )
}

function Sidebar({ children, ...props }: TabListProps) {
  return (
    <View style={styles.side}>
      <View style={styles.brand}>
        <TrackerLogo />
        <View>
          <Text style={[T.h2, { fontSize: 17 }]}>Pocket</Text>
          <Text style={T.tiny}>Crypto portfolio tracker</Text>
        </View>
      </View>
      <View {...props} style={{ gap: 4 }} accessibilityRole="tablist">
        {children}
      </View>
      <View style={{ flex: 1 }} />
      <Pressable
        onPress={() => router.push('/demo')}
        accessibilityRole="link"
        accessibilityLabel="Demo: simulated wallet and merchant, fictional coins and money"
        style={({ hovered }: { pressed: boolean; hovered?: boolean }) => [styles.demoCard, hovered && { borderColor: 'rgba(252,211,77,0.6)' }]}
      >
        <View style={styles.demoTag}>
          <Text style={styles.demoTagText}>DEMO · SIMULATION</Text>
        </View>
        <Text style={[T.body, { fontWeight: '600', marginTop: 6 }]}>Wallet & merchant</Text>
        <Text style={[T.tiny, { marginTop: 2 }]}>Fictional coins and money. A React Native wallet + café dashboard on one Redux store.</Text>
      </Pressable>
      <Attribution style={{ marginTop: S.md }} />
    </View>
  )
}

type TabButtonProps = Omit<TabTriggerSlotProps, 'ref'> & { icon: IconName; label: string; wide: boolean; badge?: number; ref?: unknown }

function TabButton({ icon, label, wide, badge, isFocused, ref: _ref, ...props }: TabButtonProps) {
  const badgeEl = badge ? (
    <View style={styles.badge}>
      <Text style={styles.badgeText}>{badge}</Text>
    </View>
  ) : null
  if (wide)
    return (
      <Pressable
        {...props}
        accessibilityRole="tab"
        accessibilityState={{ selected: !!isFocused }}
        accessibilityLabel={badge ? `${label}, ${badge} triggered` : label}
        style={({ hovered }: { pressed: boolean; hovered?: boolean }) => [styles.sideItem, isFocused ? { backgroundColor: C.accentSoft } : hovered ? { backgroundColor: C.surface } : null]}
      >
        <Icon name={icon} size={19} color={isFocused ? C.accentText : C.muted} />
        <Text style={[styles.sideLabel, isFocused && { color: C.text }]}>{label}</Text>
        {badgeEl}
      </Pressable>
    )
  return (
    <Pressable {...props} style={styles.btn} accessibilityRole="tab" accessibilityState={{ selected: !!isFocused }} accessibilityLabel={badge ? `${label}, ${badge} triggered` : label}>
      <View style={[styles.pill, isFocused && { backgroundColor: C.accentSoft }]}>
        <Icon name={icon} size={20} color={isFocused ? C.accentText : C.subtle} />
        {badge ? <View style={styles.dot} /> : null}
      </View>
      <Text style={[styles.label, isFocused && { color: C.text }]}>{label}</Text>
    </Pressable>
  )
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', backgroundColor: C.bg, borderTopWidth: 1, borderTopColor: C.line, paddingTop: 6 },
  btn: { flex: 1, alignItems: 'center', gap: 2 },
  pill: { paddingHorizontal: 14, paddingVertical: 4, borderRadius: 999 },
  demoPill: { backgroundColor: 'rgba(252,211,77,0.1)' },
  label: { color: C.subtle, fontSize: 11, fontWeight: '600' },
  dot: { position: 'absolute', top: 2, right: 10, width: 8, height: 8, borderRadius: 4, backgroundColor: C.warn },
  side: { width: 248, backgroundColor: C.bg, borderRightWidth: 1, borderRightColor: C.line, padding: S.lg, gap: S.lg },
  brand: { flexDirection: 'row', alignItems: 'center', gap: S.md, paddingHorizontal: S.xs, paddingBottom: S.sm },
  sideItem: { flexDirection: 'row', alignItems: 'center', gap: S.md, paddingVertical: 10, paddingHorizontal: S.md, borderRadius: R.md },
  sideLabel: { color: C.muted, fontSize: 15, fontWeight: '600', flex: 1 },
  badge: { minWidth: 20, height: 20, borderRadius: 10, backgroundColor: C.warn, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 5 },
  badgeText: { color: '#1c1917', fontSize: 11, fontWeight: '800' },
  demoCard: { borderWidth: 1, borderStyle: 'dashed', borderColor: 'rgba(252,211,77,0.35)', backgroundColor: 'rgba(252,211,77,0.05)', borderRadius: R.lg, padding: S.md },
  demoTag: { alignSelf: 'flex-start', backgroundColor: 'rgba(252,211,77,0.15)', borderRadius: 4, paddingHorizontal: 6, paddingVertical: 2 },
  demoTagText: { color: '#fde68a', fontSize: 10, fontWeight: '800', letterSpacing: 0.6 },
})
