import { ScrollView } from 'react-native'
import { BusinessDashboard } from '@/features/business/BusinessDashboard'
import { C, S } from '@/theme'

/** On phones and narrow web the café dashboard is a tab inside the wallet. */
export default function BusinessTab() {
  return (
    <ScrollView style={{ flex: 1, backgroundColor: C.app }} contentContainerStyle={{ padding: S.lg, paddingBottom: S.xxl }}>
      <BusinessDashboard />
    </ScrollView>
  )
}
