import { router } from 'expo-router'
import { TabList, TabSlot, TabTrigger, Tabs, type TabListProps, type TabTriggerSlotProps } from 'expo-router/ui'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Icon, type IconName } from '@/components/Icon'
import { useAppSelector, useIsWideWeb } from '@/store/hooks'
import { DemoEntry, darkScope } from '@/components/ui'
import { Wordmark } from '@/tracker/ui'
import { C, font, R, S } from '@/theme'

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
    <View style={[styles.bar, { paddingBottom: Math.max(insets.bottom, 8) }]}>
      {/* Only the four tabs sit in the tablist; Demo is a link beside it. */}
      <View {...props} style={styles.barTabs} accessibilityRole="tablist">
        {children}
      </View>
      <Pressable onPress={() => router.push('/demo')} style={styles.btn} accessibilityRole="link" accessibilityLabel="Demo: simulated wallet and merchant, play money">
        <View {...darkScope} style={[styles.pill, styles.demoPill]}>
          <Icon name="store" size={20} color="#E0A43A" />
        </View>
        <Text style={styles.label}>Demo</Text>
      </Pressable>
    </View>
  )
}

function Sidebar({ children, ...props }: TabListProps) {
  return (
    <View style={styles.side}>
      <View style={styles.brand}>
        <Wordmark size={30} sub="Crypto portfolio tracker" />
      </View>
      <View {...props} style={{ gap: 2 }} accessibilityRole="tablist">
        {children}
      </View>
      <View style={{ flex: 1 }} />
      <DemoEntry onPress={() => router.push('/demo')} />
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
        style={({ hovered }: { pressed: boolean; hovered?: boolean }) => [styles.sideItem, isFocused ? { backgroundColor: C.surface2 } : hovered ? { backgroundColor: C.surface } : null]}
      >
        {isFocused ? <View style={styles.sideRail} /> : null}
        <Icon name={icon} size={19} color={isFocused ? C.accentHi : C.muted} />
        <Text style={[styles.sideLabel, isFocused && { color: C.text }]}>{label}</Text>
        {badgeEl}
      </Pressable>
    )
  return (
    <Pressable {...props} style={styles.btn} accessibilityRole="tab" accessibilityState={{ selected: !!isFocused }} accessibilityLabel={badge ? `${label}, ${badge} triggered` : label}>
      <View style={[styles.pill, isFocused && { backgroundColor: C.accentSoft }]}>
        <Icon name={icon} size={20} color={isFocused ? C.accentHi : C.muted} />
        {badge ? <View style={styles.dot} /> : null}
      </View>
      <Text style={[styles.label, isFocused && { color: C.text }]}>{label}</Text>
    </Pressable>
  )
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', backgroundColor: C.surface, borderTopWidth: 1, borderTopColor: C.line, paddingTop: 6 },
  barTabs: { flex: 4, flexDirection: 'row' },
  btn: { flex: 1, alignItems: 'center', gap: 2, minHeight: 48 },
  pill: { paddingHorizontal: 16, paddingVertical: 4, borderRadius: 999 },
  demoPill: { backgroundColor: '#1C170D', borderWidth: 1, borderColor: 'rgba(224,164,58,0.4)', paddingVertical: 3 },
  label: { ...font('text', 500), color: C.muted, fontSize: 11 },
  dot: { position: 'absolute', top: 2, right: 10, width: 8, height: 8, borderRadius: 4, backgroundColor: C.warn },
  side: { width: 256, backgroundColor: C.surface, borderRightWidth: 1, borderRightColor: C.line, paddingHorizontal: S.md, paddingVertical: S.xl, gap: S.xl },
  brand: { paddingHorizontal: S.sm },
  sideItem: { flexDirection: 'row', alignItems: 'center', gap: S.md, minHeight: 44, paddingHorizontal: S.md, borderRadius: R.md },
  sideRail: { position: 'absolute', left: 0, top: 12, bottom: 12, width: 3, borderRadius: 2, backgroundColor: C.accentHi },
  sideLabel: { ...font('text', 500), color: C.muted, fontSize: 15, flex: 1 },
  badge: { minWidth: 20, height: 20, borderRadius: 10, backgroundColor: C.warn, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 5 },
  badgeText: { ...font('text', 700), color: C.surface, fontSize: 11 },
})
