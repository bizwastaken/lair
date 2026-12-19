<script lang="ts" module>
  import Leaf from '@lucide/svelte/icons/leaf';
  import IcMusic from '@lucide/svelte/icons/music';
  import IcPlay from '@lucide/svelte/icons/play';
  import IcPause from '@lucide/svelte/icons/pause';
  import IcSkipForward from '@lucide/svelte/icons/skip-forward';
  import IcSkipBack from '@lucide/svelte/icons/skip-back';
  import IcSquare from '@lucide/svelte/icons/square';
  import IcVolume2 from '@lucide/svelte/icons/volume-2';
  import IcHeart from '@lucide/svelte/icons/heart';
  import IcBookMarked from '@lucide/svelte/icons/book-marked';
  import IcMonitor from '@lucide/svelte/icons/monitor';
  import IcWind from '@lucide/svelte/icons/wind';
  import IcListOrdered from '@lucide/svelte/icons/list-ordered';
  import IcSkull from '@lucide/svelte/icons/skull';
  import ArrowLeft from '@lucide/svelte/icons/arrow-left';
  import BookOpen from '@lucide/svelte/icons/book-open';
  import CalendarDays from '@lucide/svelte/icons/calendar-days';
  import Castle from '@lucide/svelte/icons/castle';
  import Check from '@lucide/svelte/icons/check';
  import Users from '@lucide/svelte/icons/users';
  import GitFork from '@lucide/svelte/icons/git-fork';
  import Shapes from '@lucide/svelte/icons/shapes';
  import StickyNote from '@lucide/svelte/icons/sticky-note';
  import ImagePlus from '@lucide/svelte/icons/image-plus';
  import Maximize from '@lucide/svelte/icons/maximize';
  import Undo2 from '@lucide/svelte/icons/undo-2';
  import Redo2 from '@lucide/svelte/icons/redo-2';
  import Globe from '@lucide/svelte/icons/globe';
  import SquareDashed from '@lucide/svelte/icons/square-dashed';
  import Palette from '@lucide/svelte/icons/palette';
  import MoveRight from '@lucide/svelte/icons/move-right';
  import ArrowRightLeft from '@lucide/svelte/icons/arrow-right-left';
  import Minus from '@lucide/svelte/icons/minus';
  import ChevronLeft from '@lucide/svelte/icons/chevron-left';
  import ChartGantt from '@lucide/svelte/icons/chart-gantt';
  import Moon from '@lucide/svelte/icons/moon';
  import Columns2 from '@lucide/svelte/icons/columns-2';
  import ChevronDown from '@lucide/svelte/icons/chevron-down';
  import ChevronRight from '@lucide/svelte/icons/chevron-right';
  import Dices from '@lucide/svelte/icons/dices';
  import Eye from '@lucide/svelte/icons/eye';
  import EyeOff from '@lucide/svelte/icons/eye-off';
  import Feather from '@lucide/svelte/icons/feather';
  import FileText from '@lucide/svelte/icons/file-text';
  import Folder from '@lucide/svelte/icons/folder';
  import Gem from '@lucide/svelte/icons/gem';
  import Hourglass from '@lucide/svelte/icons/hourglass';
  import House from '@lucide/svelte/icons/house';
  import ImageIcon from '@lucide/svelte/icons/image';
  import LayoutDashboard from '@lucide/svelte/icons/layout-dashboard';
  import Layers from '@lucide/svelte/icons/layers';
  import Link from '@lucide/svelte/icons/link';
  import MapIcon from '@lucide/svelte/icons/map';
  import MapPin from '@lucide/svelte/icons/map-pin';
  import Network from '@lucide/svelte/icons/network';
  import PawPrint from '@lucide/svelte/icons/paw-print';
  import Pencil from '@lucide/svelte/icons/pencil';
  import Pin from '@lucide/svelte/icons/pin';
  import IcMove from '@lucide/svelte/icons/move';
  import IcScissors from '@lucide/svelte/icons/scissors';
  import IcCopy from '@lucide/svelte/icons/copy';
  import IcClipboardPaste from '@lucide/svelte/icons/clipboard-paste';
  import IcBold from '@lucide/svelte/icons/bold';
  import IcItalic from '@lucide/svelte/icons/italic';
  import IcHeading2 from '@lucide/svelte/icons/heading-2';
  import IcEyeClosed from '@lucide/svelte/icons/eye-closed';
  import IcRotateCcw from '@lucide/svelte/icons/rotate-ccw';
  import Ellipsis from '@lucide/svelte/icons/ellipsis';
  import CornerLeftUp from '@lucide/svelte/icons/corner-left-up';
  import Plus from '@lucide/svelte/icons/plus';
  import ScrollText from '@lucide/svelte/icons/scroll-text';
  import Search from '@lucide/svelte/icons/search';
  import Settings from '@lucide/svelte/icons/settings';
  import Shield from '@lucide/svelte/icons/shield';
  import Sparkles from '@lucide/svelte/icons/sparkles';
  import Swords from '@lucide/svelte/icons/swords';
  import Trash2 from '@lucide/svelte/icons/trash-2';
  import UserRound from '@lucide/svelte/icons/user-round';
  import X from '@lucide/svelte/icons/x';

  export const ICONS = {
    leaf: Leaf, 'arrow-left': ArrowLeft, 'book-open': BookOpen, 'calendar-days': CalendarDays, castle: Castle, check: Check,
    'shapes': Shapes, 'sticky-note': StickyNote, 'image-plus': ImagePlus, 'maximize': Maximize, 'undo-2': Undo2, 'redo-2': Redo2, 'globe': Globe, 'square-dashed': SquareDashed, 'palette': Palette, 'move-right': MoveRight, 'arrow-right-left': ArrowRightLeft, 'minus': Minus,
    'chevron-down': ChevronDown, 'chevron-left': ChevronLeft, 'chart-gantt': ChartGantt, moon: Moon, 'columns-2': Columns2, 'chevron-right': ChevronRight, dices: Dices, eye: Eye, 'eye-off': EyeOff,
    feather: Feather, 'file-text': FileText, folder: Folder, gem: Gem, hourglass: Hourglass, house: House, image: ImageIcon,
    layers: Layers, move: IcMove, 'scissors': IcScissors, 'copy': IcCopy, 'clipboard-paste': IcClipboardPaste, 'bold': IcBold, 'italic': IcItalic, 'heading-2': IcHeading2, 'eye-closed': IcEyeClosed, 'rotate-ccw': IcRotateCcw, ellipsis: Ellipsis, 'corner-left-up': CornerLeftUp, 'layout-dashboard': LayoutDashboard, link: Link, map: MapIcon, 'map-pin': MapPin, network: Network, 'paw-print': PawPrint,
    pencil: Pencil, pin: Pin, plus: Plus, 'scroll-text': ScrollText, search: Search, settings: Settings,
    shield: Shield, sparkles: Sparkles, swords: Swords, users: Users, 'git-fork': GitFork, 'trash-2': Trash2, 'user-round': UserRound, x: X,
    'music': IcMusic,
    'play': IcPlay,
    'pause': IcPause,
    'skip-forward': IcSkipForward,
    'skip-back': IcSkipBack,
    'square': IcSquare,
    'volume-2': IcVolume2,
    'heart': IcHeart,
    'book-marked': IcBookMarked,
    'monitor': IcMonitor,
    'wind': IcWind,
    'list-ordered': IcListOrdered,
    'skull': IcSkull,

  } as const;

  /** Icons offered when editing a type. */
  export const TYPE_ICONS = ['leaf', 'user-round', 'map-pin', 'castle', 'shield', 'scroll-text', 'calendar-days', 'gem', 'paw-print', 'hourglass', 'book-open', 'feather', 'swords', 'sparkles', 'map', 'file-text', 'layers'];
</script>

<script lang="ts">
  let { name, size = 16, stroke = 1.75 }: { name: string; size?: number; stroke?: number } = $props();
  const Cmp = $derived(ICONS[name as keyof typeof ICONS] ?? FileText);
</script>

<Cmp {size} strokeWidth={stroke} />
