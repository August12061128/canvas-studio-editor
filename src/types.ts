export type Locale = 'zh-CN' | 'en-US'

export type ElementType = 'rect' | 'ellipse' | 'text' | 'image'

export interface BaseElement {
  id: string
  type: ElementType
  x: number
  y: number
  w: number
  h: number
  rotation: number
  opacity: number
  layerName?: string
  groupNames?: Record<string,string>
  groupPath?: string[]
  groupLocks?: string[]
  selfLocked?: boolean
  locked?: boolean
  hidden?: boolean
  name?: string
}

export interface RectElement extends BaseElement {
  type: 'rect'
  radius: number
  fill: string
  stroke: string
  strokeWidth: number
}

export interface EllipseElement extends BaseElement {
  type: 'ellipse'
  fill: string
  stroke: string
  strokeWidth: number
}

export interface TextElement extends BaseElement {
  type: 'text'
  text: string
  fontSize: number
  fontFamily?: string
  fontWeight: 400 | 500 | 600 | 700
  color: string
  align: 'left' | 'center' | 'right'
  lineHeight: number
}

export interface ImageElement extends BaseElement {
  type: 'image'
  src: string
  radius: number
}

export type Element = RectElement | EllipseElement | TextElement | ImageElement

export interface Artboard {
  w: number
  h: number
}

export interface Doc {
  version: 1
  name: string
  artboard: Artboard
  elements: Element[]
}

export interface Viewport {
  scale: number
  tx: number
  ty: number
}

export interface Snapshot {
  elements: Element[]
  selection: string[]
  artboard: Artboard
}

export type TemplateCategory =
  | 'cover'
  | 'poster'
  | 'social'
  | 'auth'
  | 'card'
  | 'dashboard'
  | 'mobile'
  | 'ecommerce'
  | 'banner'

export interface LocalizedText {
  'zh-CN': string
  'en-US': string
}

export interface TemplateDef {
  id: string
  title: LocalizedText
  description: LocalizedText
  category: TemplateCategory
  artboard: Artboard
  elements: Element[]
  cover: string
}

export type InspirationSource = 'dribbble' | 'pinterest' | 'behance'

export type StyleLayout =
  | 'app'
  | 'webapp'
  | 'mobile'
  | 'dashboard'
  | 'poster'
  | 'card'
  | 'landing'
  | 'social'
  | 'typography'
  | 'gradient'

export type BlueprintSectionType =
  | 'hero'
  | 'search'
  | 'chips'
  | 'cards'
  | 'list'
  | 'stats'
  | 'chart'
  | 'table'
  | 'media'
  | 'banner'
  | 'profile'
  | 'form'

export interface BlueprintItem {
  title: string
  subtitle?: string
  meta?: string
  value?: string
  tag?: string
}

export interface BlueprintSection {
  type: BlueprintSectionType
  title?: string
  subtitle?: string
  cta?: string
  columns?: string[]
  items: BlueprintItem[]
}

export interface PageBlueprint {
  kind: 'app' | 'webapp'
  appName: string
  screen: string
  nav: string[]
  actions: string[]
  sections: BlueprintSection[]
}

export interface StylePalette {
  bg: string
  bg2: string
  accent: string
  accent2: string
  fg: string
  muted: string
  panel: string
  dark: boolean
}

export interface StyleSkill {
  id: string
  name: LocalizedText
  layout: StyleLayout
  palette: StylePalette
  displaySize: number
  bodySize: number
  weight: 400 | 500 | 600 | 700
  keywords: string[]
  prompt: LocalizedText
  summary?: LocalizedText
  typography?: LocalizedText
  spacing?: LocalizedText
  motifs?: string[]
  generated?: boolean
  local?: boolean
}

export interface Inspiration {
  id: string
  title: string
  source: InspirationSource
  author?: string
  sourceUrl: string
  thumbUrl: string
  width: number
  height: number
  category: TemplateCategory
  tags: string[]
  skill: StyleSkill
}

export type AiAttachmentKind = 'image' | 'json' | 'text' | 'skill'

export interface AiAttachment {
  id: string
  kind: AiAttachmentKind
  name: string
  thumbUrl?: string
  dataUrl?: string
  text?: string
  width?: number
  height?: number
  palette?: string[]
  skill?: StyleSkill
  elements?: Element[]
  artboard?: Artboard
}

export interface DesignIntent {
  layout: StyleLayout
  title: string
  subtitle: string
  label: string
  cta: string
  meta: string
  image?: string
  palette: StylePalette
  paletteKey: string
  seed: number
  density: number
  titleScale?: number
  blueprint?: PageBlueprint
  skillName?: LocalizedText
  skillPrompt?: LocalizedText
}

export interface AiDesign {
  id: string
  name: string
  elements: Element[]
  artboard: Artboard
  palette: string[]
  intent?: DesignIntent
  skillName?: LocalizedText
  summary: string
}

export type AiProvider = 'claude' | 'kimi' | 'local'

export interface AiStyleSkillPlan {
  name: string
  summary: string
  keywords: string[]
  layout: StyleLayout
  palette: Omit<StylePalette, 'dark'>
  typography: string
  spacing: string
  motifs: string[]
  prompt: string
}

export interface AiDesignPlan {
  analysis?: string
  screens?: PageBlueprint[]
  layout: StyleLayout
  width: number
  height: number
  title: string
  subtitle: string
  label: string
  cta: string
  meta: string
  palette: Omit<StylePalette, 'dark'>
  blueprint?: PageBlueprint
  styleSkill?: AiStyleSkillPlan
  density: number
  titleScale: number
  reply: string
  suggestions: string[]
}

export interface AiRemoteResult {
  provider: 'claude' | 'kimi'
  model: string
  plan: AiDesignPlan
}

export interface AiMessage {
  id: string
  role: 'user' | 'assistant'
  text: string
  at: number
  attachments?: AiAttachment[]
  design?: AiDesign
  suite?: AiDesign[]
  skill?: StyleSkill
  suggestions?: string[]
  pending?: boolean
  error?: boolean
  provider?: AiProvider
}

export interface AiState {
  open: boolean
  messages: AiMessage[]
  input: string
  attachments: AiAttachment[]
  generating: boolean
  processing: boolean
  runId: number
  apiConfigured: boolean | null
  apiError: boolean
  apiProvider: 'claude' | 'kimi'
  model: string
}

export interface Board {
  id: string
  name: string
  createdAt: number
  itemIds: string[]
}

export interface LibraryState {
  version: 1
  boards: Board[]
  savedIds: string[]
}

export interface Settings {
  version: 1
  locale: Locale
}

export type PanelTab = 'layers' | 'elements' | 'ideas'
export type IdeasTab = 'discover' | 'my'
export type SheetKind = 'add' | 'layers' | 'align' | 'more' | 'properties' | 'ideas'

export type ModalState =
  | null
  | { type: 'help' }
  | { type: 'clear' }
  | { type: 'deleteBoard'; boardId: string }
  | { type: 'templateUse'; templateId: string }
  | { type: 'templatePreview'; templateId: string }
  | { type: 'skill'; entryId: string }
  | { type: 'saveToBoard'; inspirationId: string }
  | { type: 'boardCreate' }

export interface ToastItem {
  id: string
  message: string
}

export interface UIState {
  leftTab: PanelTab
  ideasTab: IdeasTab
  activeBoardId: string | null
  sheet: SheetKind | null
  modal: ModalState
  toasts: ToastItem[]
  editingId: string | null
  referenceId: string | null
  referenceOpacity: number
  referenceScale: number
  showHelpHint: boolean
  multiSelectMode: boolean
}

export type AlignKind =
  | 'left'
  | 'centerH'
  | 'right'
  | 'top'
  | 'centerV'
  | 'bottom'
