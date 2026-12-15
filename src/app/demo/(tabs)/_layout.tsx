import { TabList, TabSlot, TabTrigger, Tabs, type TabListProps, type TabTriggerSlotProps } from 'expo-router/ui'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Icon, type IconName } from '@/components/Icon'
import { useIsWideWeb } from '@/store/hooks'
import { C, DEMO_ACCENT, font } from '@/theme'

/**
 * Custom bottom tab bar (expo-router/ui headless tabs) so it looks the same on
 * iOS, Android and the web. The Business tab disappears on wide web screens,
 * where the dashboard sits beside the phone instead.
 */
export default function TabLayout() {
  const wide = useIsWideWeb()
  return (
    <Tabs>
      <TabSlot style={{ flex: 1 }} />
      <TabList asChild>
        <TabBar>
          <TabTrigger name="index" href="/demo" asChild>
            <TabButton icon="home" label="Home" />
          </TabTrigger>
          <TabTrigger name="activity" href="/demo/activity" asChild>
            <TabButton icon="activity" label="Activity" />
          </TabTrigger>
          <TabTrigger name="cash" href="/demo/cash" asChild>
            <TabButton icon="cash" label="Cash" />
          </TabTrigger>
          {!wide && (
            <TabTrigger name="business" href="/demo/business" asChild>
              <TabButton icon="store" label="Business" />
            </TabTrigger>
          )}
          <TabTrigger name="settings" href="/demo/settings" asChild>
            <TabButton icon="settings" label="Settings" />
          </TabTrigger>
        </TabBar>
      </TabList>
    </Tabs>
  )
}

function TabBar({ children, ...props }: TabListProps) {
  const insets = useSafeAreaInsets()
  return (
    <View {...props} style={[styles.bar, { paddingBottom: Math.max(insets.bottom, 8) }]} accessibilityRole="tablist">
      {children}
    </View>
  )
}

type TabButtonProps = Omit<TabTriggerSlotProps, 'ref'> & { icon: IconName; label: string; ref?: unknown }

function TabButton({ icon, label, isFocused, ref: _ref, ...props }: TabButtonProps) {
  return (
    <Pressable {...props} style={styles.btn} accessibilityRole="tab" accessibilityState={{ selected: !!isFocused }} accessibilityLabel={label}>
      <View style={[styles.pill, isFocused && { backgroundColor: DEMO_ACCENT.accentSoft }]}>
        <Icon name={icon} size={20} color={isFocused ? DEMO_ACCENT.accentText : C.muted} />
      </View>
      <Text style={[styles.label, isFocused && { color: C.text }]}>{label}</Text>
    </Pressable>
  )
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', backgroundColor: C.surface, borderTopWidth: 1, borderTopColor: C.line, paddingTop: 6 },
  btn: { flex: 1, alignItems: 'center', gap: 2, minHeight: 48 },
  pill: { paddingHorizontal: 16, paddingVertical: 4, borderRadius: 999 },
  label: { ...font('text', 500), color: C.muted, fontSize: 11 },
})
