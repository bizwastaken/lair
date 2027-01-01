<script lang="ts" module>
  import AudioLines from '@lucide/svelte/icons/audio-lines';
  import LayoutGrid from '@lucide/svelte/icons/layout-grid';
  import Upload from '@lucide/svelte/icons/upload';
  import Settings2 from '@lucide/svelte/icons/settings-2';
  import GripVertical from '@lucide/svelte/icons/grip-vertical';
  import MkFlameKindling from '@lucide/svelte/icons/flame-kindling';
  import MkLandmark from '@lucide/svelte/icons/landmark';
  import MkPyramid from '@lucide/svelte/icons/pyramid';
  import MkGhost from '@lucide/svelte/icons/ghost';
  import MkKeyRound from '@lucide/svelte/icons/key-round';
  import MkWandSparkles from '@lucide/svelte/icons/wand-sparkles';
  import MkMoonStar from '@lucide/svelte/icons/moon-star';
  import MkSnowflake from '@lucide/svelte/icons/snowflake';
  import MkTreePalm from '@lucide/svelte/icons/tree-palm';
  import MkAnvil from '@lucide/svelte/icons/anvil';
  import DmActivity from '@lucide/svelte/icons/activity';
  import DmAnchor from '@lucide/svelte/icons/anchor';
  import DmArrowDownToLine from '@lucide/svelte/icons/arrow-down-to-line';
  import DmBatteryLow from '@lucide/svelte/icons/battery-low';
  import DmBed from '@lucide/svelte/icons/bed';
  import DmBicepsFlexed from '@lucide/svelte/icons/biceps-flexed';
  import DmBone from '@lucide/svelte/icons/bone';
  import DmBox from '@lucide/svelte/icons/box';
  import DmCloudLightning from '@lucide/svelte/icons/cloud-lightning';
  import DmCrosshair from '@lucide/svelte/icons/crosshair';
  import DmDice5 from '@lucide/svelte/icons/dice-5';
  import DmFootprints from '@lucide/svelte/icons/footprints';
  import DmGrid3x3 from '@lucide/svelte/icons/grid-3x3';
  import DmHammer from '@lucide/svelte/icons/hammer';
  import DmHand from '@lucide/svelte/icons/hand';
  import DmHeartCrack from '@lucide/svelte/icons/heart-crack';
  import DmLamp from '@lucide/svelte/icons/lamp';
  import DmMessageCircleQuestion from '@lucide/svelte/icons/message-circle-question';
  import DmMoveHorizontal from '@lucide/svelte/icons/move-horizontal';
  import DmPiggyBank from '@lucide/svelte/icons/piggy-bank';
  import DmRabbit from '@lucide/svelte/icons/rabbit';
  import DmSailboat from '@lucide/svelte/icons/sailboat';
  import DmShieldHalf from '@lucide/svelte/icons/shield-half';
  import DmSpade from '@lucide/svelte/icons/spade';
  import DmTarget from '@lucide/svelte/icons/target';
  import DmUtensils from '@lucide/svelte/icons/utensils';
  import DmArmchair from '@lucide/svelte/icons/armchair';
  import DmSlidersHorizontal from '@lucide/svelte/icons/sliders-horizontal';
  import VtCloudFog from '@lucide/svelte/icons/cloud-fog';
  import VtBrush from '@lucide/svelte/icons/brush';
  import VtDoorClosed from '@lucide/svelte/icons/door-closed';
  import VtLasso from '@lucide/svelte/icons/lasso';
  import VtScan from '@lucide/svelte/icons/scan';
  import VtSun from '@lucide/svelte/icons/sun';
  import VtNotebookText from '@lucide/svelte/icons/notebook-text';
  import VtTriangleAlert from '@lucide/svelte/icons/triangle-alert';
  import VtLockKeyhole from '@lucide/svelte/icons/lock-keyhole';
  import VtEraser from '@lucide/svelte/icons/eraser';
  import VtMinimize from '@lucide/svelte/icons/minimize';
  import VtSpline from '@lucide/svelte/icons/spline';
  import VtCloudRain from '@lucide/svelte/icons/cloud-rain';
  import VtCloudSnow from '@lucide/svelte/icons/cloud-snow';
  import VtList from '@lucide/svelte/icons/list';
  import DoorOpen from '@lucide/svelte/icons/door-open';
  import Archive from '@lucide/svelte/icons/archive';
  import Keyboard from '@lucide/svelte/icons/keyboard';
  import Puzzle from '@lucide/svelte/icons/puzzle';
  import Toolbox from '@lucide/svelte/icons/toolbox';
  import Rows2 from '@lucide/svelte/icons/rows-2';
  import ArrowDown from '@lucide/svelte/icons/arrow-down';
  import ArrowUp from '@lucide/svelte/icons/arrow-up';
  import HeartPlus from '@lucide/svelte/icons/heart-plus';
  import Lock from '@lucide/svelte/icons/lock';
  import LockOpen from '@lucide/svelte/icons/lock-open';
  import Waves from '@lucide/svelte/icons/waves';
  import Orbit from '@lucide/svelte/icons/orbit';
  import IcBeer from '@lucide/svelte/icons/beer';
  import IcStore from '@lucide/svelte/icons/store';
  import IcSignpost from '@lucide/svelte/icons/signpost';
  import IcChurch from '@lucide/svelte/icons/church';
  import IcTrees from '@lucide/svelte/icons/trees';
  import IcShip from '@lucide/svelte/icons/ship';
  import IcMountain from '@lucide/svelte/icons/mountain';
  import IcCoins from '@lucide/svelte/icons/coins';
  import IcMessageSquare from '@lucide/svelte/icons/message-square';
  import IcFlag from '@lucide/svelte/icons/flag';
  import IcFlaskConical from '@lucide/svelte/icons/flask-conical';
  import IcSprout from '@lucide/svelte/icons/sprout';
  import IcScale from '@lucide/svelte/icons/scale';
  import IcCompass from '@lucide/svelte/icons/compass';
  import IcHistory from '@lucide/svelte/icons/history';
  import Leaf from '@lucide/svelte/icons/leaf';
  import IcMusic from '@lucide/svelte/icons/music';
  import Clapperboard from '@lucide/svelte/icons/clapperboard';
  import IcPlay from '@lucide/svelte/icons/play';
  import IcPause from '@lucide/svelte/icons/pause';
  import IcSkipForward from '@lucide/svelte/icons/skip-forward';
  import IcSkipBack from '@lucide/svelte/icons/skip-back';
  import IcSquare from '@lucide/svelte/icons/square';
  import IcVolume2 from '@lucide/svelte/icons/volume-2';
  import IcHeart from '@lucide/svelte/icons/heart';
  import Library from '@lucide/svelte/icons/library';
  import IcBookMarked from '@lucide/svelte/icons/book-marked';
  import IcMonitor from '@lucide/svelte/icons/monitor';
  import IcWind from '@lucide/svelte/icons/wind';
  import ListChecks from '@lucide/svelte/icons/list-checks';
  import IcListOrdered from '@lucide/svelte/icons/list-ordered';
  import IcSkull from '@lucide/svelte/icons/skull';
  import Popout from '@lucide/svelte/icons/square-arrow-out-up-right';
  import PanelRight from '@lucide/svelte/icons/panel-right';
  import PanelLeft from '@lucide/svelte/icons/panel-left';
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
  import ArrowRight from '@lucide/svelte/icons/arrow-right';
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
  import FolderOpen from '@lucide/svelte/icons/folder-open';
  import FolderPlus from '@lucide/svelte/icons/folder-plus';
  import ChevronsDownUp from '@lucide/svelte/icons/chevrons-down-up';
  import ChevronsUpDown from '@lucide/svelte/icons/chevrons-up-down';
  import Gem from '@lucide/svelte/icons/gem';
  import Flame from '@lucide/svelte/icons/flame';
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
  import Highlighter from '@lucide/svelte/icons/highlighter';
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
  import IcRepeat from '@lucide/svelte/icons/repeat';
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
  import UserPlus from '@lucide/svelte/icons/user-plus';
  import UserRound from '@lucide/svelte/icons/user-round';
  import X from '@lucide/svelte/icons/x';

  import Shuffle from '@lucide/svelte/icons/shuffle';
  import CloudSun from '@lucide/svelte/icons/cloud-sun';
  import FilePlus from '@lucide/svelte/icons/file-plus';
  import Dna from '@lucide/svelte/icons/dna';
  import Crown from '@lucide/svelte/icons/crown';
  import Wand from '@lucide/svelte/icons/wand';
  import Star from '@lucide/svelte/icons/star';
  import Tent from '@lucide/svelte/icons/tent';
  import Sword from '@lucide/svelte/icons/sword';
  import Route from '@lucide/svelte/icons/route';
  import Ruler from '@lucide/svelte/icons/ruler';
  import BrickWall from '@lucide/svelte/icons/brick-wall';
  import Circle from '@lucide/svelte/icons/circle';
  import Triangle from '@lucide/svelte/icons/triangle';
  import Grid2X2 from '@lucide/svelte/icons/grid-2x2';

  export const ICONS = {
    'activity':DmActivity, 'anchor':DmAnchor, 'arrow-down-to-line':DmArrowDownToLine, 'battery-low':DmBatteryLow, 'bed':DmBed, 'biceps-flexed':DmBicepsFlexed, 'bone':DmBone, 'box':DmBox, 'cloud-lightning':DmCloudLightning, 'crosshair':DmCrosshair, 'dice-5':DmDice5, 'footprints':DmFootprints, 'grid-3x3':DmGrid3x3, 'hammer':DmHammer, 'hand':DmHand, 'heart-crack':DmHeartCrack, 'lamp':DmLamp, 'message-circle-question':DmMessageCircleQuestion, 'move-horizontal':DmMoveHorizontal, 'piggy-bank':DmPiggyBank, 'rabbit':DmRabbit, 'sailboat':DmSailboat, 'shield-half':DmShieldHalf, 'spade':DmSpade, 'target':DmTarget, 'utensils':DmUtensils, 'armchair':DmArmchair, 'sliders-horizontal':DmSlidersHorizontal,
    archive:Archive, 'door-open':DoorOpen, lock:Lock, 'lock-open':LockOpen, waves:Waves, orbit:Orbit, route: Route, ruler: Ruler, 'brick-wall': BrickWall, circle: Circle, triangle: Triangle, 'grid-2x2': Grid2X2,
    'grip-vertical':GripVertical, puzzle:Puzzle, shuffle:Shuffle, 'cloud-sun':CloudSun, 'file-plus':FilePlus,
    dna:Dna, crown:Crown, wand:Wand, star:Star, tent:Tent, sword:Sword,
    'beer': IcBeer,
    'store': IcStore,
    'signpost': IcSignpost,
    'church': IcChurch,
    'trees': IcTrees,
    'ship': IcShip,
    'mountain': IcMountain,
    'coins': IcCoins,
    'message-square': IcMessageSquare,
    keyboard:Keyboard, toolbox:Toolbox,
    'flag': IcFlag,
    'flask-conical': IcFlaskConical,
    'sprout': IcSprout,
    'scale': IcScale, 'audio-lines':AudioLines, 'layout-grid':LayoutGrid, upload:Upload, 'settings-2':Settings2,
    'compass': IcCompass,
    'history': IcHistory,
    'panel-left':PanelLeft, 'popout':Popout, 'panel-right':PanelRight, leaf: Leaf, 'arrow-left': ArrowLeft, 'book-open': BookOpen, 'calendar-days': CalendarDays, castle: Castle, check: Check,
    'shapes': Shapes, 'sticky-note': StickyNote, 'image-plus': ImagePlus, 'maximize': Maximize, 'undo-2': Undo2, 'redo-2': Redo2, 'globe': Globe, 'square-dashed': SquareDashed, 'palette': Palette, 'move-right': MoveRight, 'arrow-right': ArrowRight, 'arrow-right-left': ArrowRightLeft, 'minus': Minus,
    'chevron-down': ChevronDown, 'chevron-left': ChevronLeft, 'chart-gantt': ChartGantt, moon: Moon, 'columns-2': Columns2, 'chevron-right': ChevronRight, dices: Dices, eye: Eye, 'eye-off': EyeOff,
    feather: Feather, 'file-text': FileText, folder: Folder, 'folder-open': FolderOpen, 'folder-plus': FolderPlus, 'chevrons-down-up': ChevronsDownUp, 'chevrons-up-down': ChevronsUpDown, gem: Gem, hourglass: Hourglass, flame: Flame, house: House, image: ImageIcon,
    layers: Layers, move: IcMove, 'scissors': IcScissors, 'copy': IcCopy, 'clipboard-paste': IcClipboardPaste, 'bold': IcBold, 'italic': IcItalic, 'heading-2': IcHeading2, 'eye-closed': IcEyeClosed, 'rotate-ccw': IcRotateCcw, repeat: IcRepeat, ellipsis: Ellipsis, 'corner-left-up': CornerLeftUp, 'layout-dashboard': LayoutDashboard, link: Link, map: MapIcon, 'map-pin': MapPin, network: Network, 'paw-print': PawPrint,
    highlighter: Highlighter, pencil: Pencil, pin: Pin, plus: Plus, 'scroll-text': ScrollText, search: Search, settings: Settings,
    'flame-kindling': MkFlameKindling, 'landmark': MkLandmark, 'pyramid': MkPyramid, 'ghost': MkGhost, 'key-round': MkKeyRound, 'wand-sparkles': MkWandSparkles, 'moon-star': MkMoonStar, 'snowflake': MkSnowflake, 'tree-palm': MkTreePalm, 'anvil': MkAnvil,
    shield: Shield, sparkles: Sparkles, swords: Swords, users: Users, 'git-fork': GitFork, 'trash-2': Trash2, 'user-plus': UserPlus, 'user-round': UserRound, x: X,
    'music': IcMusic,
    'clapperboard':Clapperboard, 'play': IcPlay,
    'pause': IcPause,
    'skip-forward': IcSkipForward,
    'skip-back': IcSkipBack,
    'square': IcSquare,
    'volume-2': IcVolume2,
    'heart': IcHeart, 'heart-plus':HeartPlus, 'rows-2':Rows2, 'arrow-down':ArrowDown, 'arrow-up':ArrowUp,
    'book-marked': IcBookMarked, library: Library,
    'monitor': IcMonitor,
    'cloud-fog': VtCloudFog, 'cloud-snow': VtCloudSnow, 'brush': VtBrush, 'door-closed': VtDoorClosed, 'lasso': VtLasso, 'scan': VtScan, 'notebook-text': VtNotebookText, 'triangle-alert': VtTriangleAlert, 'lock-keyhole': VtLockKeyhole, 'eraser': VtEraser, 'minimize': VtMinimize, 'spline': VtSpline, 'cloud-rain': VtCloudRain, 'list': VtList, 'sun': VtSun,
    'wind': IcWind,
    'list-checks':ListChecks, 'list-ordered': IcListOrdered,
    'skull': IcSkull,

  } as const;

  /** Icons offered when editing a type. */
  export const TYPE_ICONS = ['user-round', 'users', 'crown', 'skull', 'ghost', 'globe', 'map', 'map-pin', 'compass', 'castle', 'landmark', 'tent', 'church', 'mountain', 'trees',
    'store', 'ship', 'orbit', 'shield', 'swords', 'wand', 'flask-conical', 'anvil', 'gem', 'coins', 'key-round', 'box', 'paw-print', 'dna', 'leaf', 'book-open',
    'scroll-text', 'feather', 'file-text', 'layers', 'hourglass', 'calendar-days', 'moon-star', 'star', 'sparkles', 'music', 'flag'];
</script>

<script lang="ts">
  let { name, size = 16, stroke = 1.75 }: { name: string; size?: number; stroke?: number } = $props();
  const Cmp = $derived(ICONS[name as keyof typeof ICONS] ?? FileText);
</script>

<Cmp {size} strokeWidth={stroke} />
