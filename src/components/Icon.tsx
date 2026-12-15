import type { ComponentType } from 'react'
import { Platform } from 'react-native'
import Activity from 'lucide-react-native/icons/activity'
import ArrowDownLeft from 'lucide-react-native/icons/arrow-down-left'
import ArrowDownRight from 'lucide-react-native/icons/arrow-down-right'
import ArrowLeftRight from 'lucide-react-native/icons/arrow-left-right'
import ArrowRight from 'lucide-react-native/icons/arrow-right'
import ArrowUpRight from 'lucide-react-native/icons/arrow-up-right'
import Banknote from 'lucide-react-native/icons/banknote'
import Bell from 'lucide-react-native/icons/bell'
import Camera from 'lucide-react-native/icons/camera'
import ChartColumn from 'lucide-react-native/icons/chart-column'
import ChartLine from 'lucide-react-native/icons/chart-line'
import Check from 'lucide-react-native/icons/check'
import ChevronLeft from 'lucide-react-native/icons/chevron-left'
import ChevronRight from 'lucide-react-native/icons/chevron-right'
import CircleCheck from 'lucide-react-native/icons/circle-check'
import ClipboardPaste from 'lucide-react-native/icons/clipboard-paste'
import Clock from 'lucide-react-native/icons/clock'
import Coins from 'lucide-react-native/icons/coins'
import Copy from 'lucide-react-native/icons/copy'
import CreditCard from 'lucide-react-native/icons/credit-card'
import Delete from 'lucide-react-native/icons/delete'
import Download from 'lucide-react-native/icons/download'
import ExternalLink from 'lucide-react-native/icons/external-link'
import Eye from 'lucide-react-native/icons/eye'
import EyeOff from 'lucide-react-native/icons/eye-off'
import FileSpreadsheet from 'lucide-react-native/icons/file-spreadsheet'
import FingerprintPattern from 'lucide-react-native/icons/fingerprint-pattern'
import House from 'lucide-react-native/icons/house'
import Info from 'lucide-react-native/icons/info'
import KeyRound from 'lucide-react-native/icons/key-round'
import Landmark from 'lucide-react-native/icons/landmark'
import Lock from 'lucide-react-native/icons/lock'
import Minus from 'lucide-react-native/icons/minus'
import Monitor from 'lucide-react-native/icons/monitor'
import Moon from 'lucide-react-native/icons/moon'
import Pencil from 'lucide-react-native/icons/pencil'
import Plus from 'lucide-react-native/icons/plus'
import QrCode from 'lucide-react-native/icons/qr-code'
import Repeat2 from 'lucide-react-native/icons/repeat-2'
import RotateCcw from 'lucide-react-native/icons/rotate-ccw'
import Search from 'lucide-react-native/icons/search'
import Send from 'lucide-react-native/icons/send'
import Settings from 'lucide-react-native/icons/settings'
import Share from 'lucide-react-native/icons/share'
import Shield from 'lucide-react-native/icons/shield'
import ShieldCheck from 'lucide-react-native/icons/shield-check'
import Star from 'lucide-react-native/icons/star'
import Store from 'lucide-react-native/icons/store'
import Sun from 'lucide-react-native/icons/sun'
import Trash2 from 'lucide-react-native/icons/trash-2'
import TriangleAlert from 'lucide-react-native/icons/triangle-alert'
import Undo2 from 'lucide-react-native/icons/undo-2'
import Upload from 'lucide-react-native/icons/upload'
import Wallet from 'lucide-react-native/icons/wallet'
import WifiOff from 'lucide-react-native/icons/wifi-off'
import X from 'lucide-react-native/icons/x'
import Zap from 'lucide-react-native/icons/zap'
import { C } from '@/theme'

type LucideProps = { size?: number; color?: string; strokeWidth?: number; fill?: string; [k: string]: unknown }

/** One icon family (Lucide), imported per icon so the bundle only carries what's used. */
const ICONS = {
  send: Send,
  request: ArrowDownLeft,
  qr: QrCode,
  plus: Plus,
  eye: Eye,
  eyeOff: EyeOff,
  search: Search,
  close: X,
  check: Check,
  back: ChevronLeft,
  chevronRight: ChevronRight,
  reset: RotateCcw,
  bolt: Zap,
  store: Store,
  wallet: Wallet,
  backspace: Delete,
  flip: Repeat2,
  card: CreditCard,
  arrowRight: ArrowRight,
  arrowUpRight: ArrowUpRight,
  arrowDownRight: ArrowDownRight,
  refund: Undo2,
  bank: Landmark,
  info: Info,
  lock: Lock,
  shield: Shield,
  shieldCheck: ShieldCheck,
  swap: ArrowLeftRight,
  buy: Plus,
  sell: Minus,
  copy: Copy,
  share: Share,
  paste: ClipboardPaste,
  camera: Camera,
  bell: Bell,
  home: House,
  activity: Activity,
  settings: Settings,
  cash: Banknote,
  fingerprint: FingerprintPattern,
  alert: TriangleAlert,
  clock: Clock,
  star: Star,
  trash: Trash2,
  edit: Pencil,
  download: Download,
  upload: Upload,
  key: KeyRound,
  chart: ChartColumn,
  chartLine: ChartLine,
  coins: Coins,
  sun: Sun,
  moon: Moon,
  monitor: Monitor,
  sheet: FileSpreadsheet,
  circleCheck: CircleCheck,
  offline: WifiOff,
  external: ExternalLink,
} satisfies Record<string, ComponentType<LucideProps>>

/** Hide decorative SVG from assistive tech. react-native-svg passes props straight to the DOM on the web, so use aria-hidden there. */
export const svgHidden =
  Platform.OS === 'web' ? ({ 'aria-hidden': true } as const) : ({ accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants' } as const)

export type IconName = keyof typeof ICONS

/** Lucide at a consistent 1.75 stroke. Decorative: labels live on the control. */
export function Icon({ name, size = 20, color = C.text, strokeWidth = 1.75, fill = 'none' }: { name: IconName; size?: number; color?: string; strokeWidth?: number; fill?: string }) {
  const Glyph = ICONS[name] as ComponentType<LucideProps>
  return <Glyph size={size} color={color} strokeWidth={strokeWidth} fill={fill} {...svgHidden} />
}
