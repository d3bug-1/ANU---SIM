import type { CourseCategory, DiagramCategory } from '../types/curriculum'

export type ArrangementMode = 'row' | 'stack' | 'chain'

export interface DiagramOnlyNodeConfig {
  id: string
  kind: 'diagram-only'
  title: string
  creditHours: number
  category: DiagramCategory
  dashedBorder?: boolean
  provenance: string
}

export interface CategoryPresentationMeta {
  category: DiagramCategory
  label: string
  shortLabel: string
  badgeStyle: 'filled' | 'outlined'
}

export interface TreeBranchSpec {
  code: string
  childMode?: 'row' | 'stack'
  children?: TreeBranchSpec[]
}

export interface LegendEntryConfig {
  category: DiagramCategory
  hours: number
  label: string
}

/**
 * Nodes present in the official Alexandria National University SIM "Course Pre-requisite(s)" diagram
 * that do not appear in src/data/courses.json. Excluded from course counts and JSON dataset.
 */
export const DIAGRAM_ONLY_NODES: Record<string, DiagramOnlyNodeConfig> = {
  'diagram-math-0': {
    id: 'diagram-math-0',
    kind: 'diagram-only',
    title: 'Math. 0',
    creditHours: 2,
    category: 'free-elective',
    dashedBorder: true,
    provenance: 'from the official diagram, not in courses.json',
  },
  'diagram-human-rights': {
    id: 'diagram-human-rights',
    kind: 'diagram-only',
    title: 'Human Rights',
    creditHours: 0,
    category: 'university',
    provenance: 'from the official diagram, not in courses.json',
  },
  'diagram-free-elective-1': {
    id: 'diagram-free-elective-1',
    kind: 'diagram-only',
    title: 'Free Elective',
    creditHours: 2,
    category: 'free-elective',
    provenance: 'from the official diagram, not in courses.json',
  },
  'diagram-free-elective-2': {
    id: 'diagram-free-elective-2',
    kind: 'diagram-only',
    title: 'Free Elective',
    creditHours: 2,
    category: 'free-elective',
    provenance: 'from the official diagram, not in courses.json',
  },
}

export const CATEGORY_PRESENTATION: Record<DiagramCategory, CategoryPresentationMeta> = {
  faculty: {
    category: 'faculty',
    label: 'Faculty Requirements',
    shortLabel: 'Faculty Req.',
    badgeStyle: 'filled',
  },
  university: {
    category: 'university',
    label: 'University Requirements',
    shortLabel: 'University Req.',
    badgeStyle: 'filled',
  },
  'program-mandatory': {
    category: 'program-mandatory',
    label: 'Program (Mandatory)',
    shortLabel: 'Mandatory',
    badgeStyle: 'filled',
  },
  'program-elective': {
    category: 'program-elective',
    label: 'Program (Elective)',
    shortLabel: 'Elective',
    badgeStyle: 'outlined',
  },
  'free-elective': {
    category: 'free-elective',
    label: 'Free Elective',
    shortLabel: 'Free Elective',
    badgeStyle: 'outlined',
  },
}

export interface CategoryVisualClasses {
  restSurface: string
  hoverSurface: string
  wideBadge: string
  compactStripe: string
  legendSwatch: string
}

export const CATEGORY_VISUAL_STYLES: Record<DiagramCategory, CategoryVisualClasses> = {
  faculty: {
    restSurface: 'border-[#c97f3b]/38 bg-[#1b1209]/78',
    hoverSurface:
      '[@media(hover:hover)]:hover:border-[#e2954e]/75 [@media(hover:hover)]:hover:bg-[#24170c]/92',
    wideBadge:
      'bg-[#c97f3b] text-[#070a10] font-semibold [@media(hover:hover)]:group-hover:bg-[#d88f4c]',
    compactStripe: 'bg-[#c97f3b]',
    legendSwatch: 'bg-[#c97f3b] text-[#070a10] border-[#c97f3b]',
  },
  university: {
    restSurface: 'border-[#4f9468]/40 bg-[#0b1811]/78',
    hoverSurface:
      '[@media(hover:hover)]:hover:border-[#62ac7d]/75 [@media(hover:hover)]:hover:bg-[#102218]/92',
    wideBadge:
      'bg-[#4f9468] text-[#070a10] font-semibold [@media(hover:hover)]:group-hover:bg-[#5ea778]',
    compactStripe: 'bg-[#4f9468]',
    legendSwatch: 'bg-[#4f9468] text-[#070a10] border-[#4f9468]',
  },
  'program-mandatory': {
    restSurface: 'border-[#3b82f6]/44 bg-[#0b1529]/86',
    hoverSurface:
      '[@media(hover:hover)]:hover:border-[#5c94ff]/80 [@media(hover:hover)]:hover:bg-[#101e3b]/95',
    wideBadge:
      'bg-[#2468ed] text-white font-semibold [@media(hover:hover)]:group-hover:bg-[#3a7bff]',
    compactStripe: 'bg-[#2468ed]',
    legendSwatch: 'bg-[#2468ed] text-white border-[#2468ed]',
  },
  'program-elective': {
    restSurface: 'border-[#7c97b8]/32 bg-[#090f1b]/76',
    hoverSurface:
      '[@media(hover:hover)]:hover:border-[#9eb9d9]/70 [@media(hover:hover)]:hover:bg-[#0f192b]/90',
    wideBadge:
      'border-r border-[#7c97b8]/65 bg-[#08101c] text-[#c2d4ea] font-medium [@media(hover:hover)]:group-hover:border-[#9eb9d9]/90 [@media(hover:hover)]:group-hover:text-white',
    compactStripe: 'border-[1.5px] border-[#7c97b8]/85 bg-transparent',
    legendSwatch: 'border-[1.5px] border-[#7c97b8]/85 bg-[#08101c] text-[#c2d4ea]',
  },
  'free-elective': {
    restSurface: 'border-slate-300/34 bg-[#0d121c]/74',
    hoverSurface: '',
    wideBadge: 'border-r border-slate-300/65 bg-[#090d14] text-slate-200 font-medium',
    compactStripe: 'border-[1.5px] border-slate-300/85 bg-transparent',
    legendSwatch: 'border-[1.5px] border-slate-300/80 bg-[#090d14] text-slate-200',
  },
}

export function getCategoryLabel(category: CourseCategory | DiagramCategory | undefined): string {
  if (!category) return 'Course'
  return CATEGORY_PRESENTATION[category]?.label ?? 'Course'
}

/**
 * Legend credit-hour totals are reproduced verbatim from the official SIM Course Pre-requisite(s) figure
 * (36 + 10 + 60 + 32 + 4 = 142 Hr., distinct from total listed catalog course hours in courses.json).
 */
export const DIAGRAM_LEGEND: LegendEntryConfig[] = [
  { category: 'faculty', hours: 36, label: 'Faculty Requirements' },
  { category: 'university', hours: 10, label: 'University Requirements' },
  { category: 'program-mandatory', hours: 60, label: 'Program (Mandatory)' },
  { category: 'program-elective', hours: 32, label: 'Program (Elective)' },
  { category: 'free-elective', hours: 4, label: 'Free Elective' },
]

export type DiagramClusterId =
  | 'A1'
  | 'A2'
  | 'A3'
  | 'A4'
  | 'B'
  | 'C'
  | 'D'
  | 'E'
  | 'F'
  | 'legend'

export const CLUSTER_REVEAL_ORDER: DiagramClusterId[] = [
  'A1',
  'A2',
  'A3',
  'A4',
  'B',
  'C',
  'D',
  'E',
  'F',
  'legend',
]

export interface ChainStepSpec {
  idOrCode: string
  connectorFromPrev: 'straight' | 'elbow' | null
}

/**
 * Presentation layout config reproducing the official ANU SIM Course Pre-requisite(s) diagram,
 * keyed strictly by JSON course codes (and explicit diagram-only IDs where absent from courses.json).
 */
export const DIAGRAM_CONFIG = {
  /** Cluster A1 [chain]: Math. 0 (diagram-only) -> Math I -> Math II -> Math III -> Math IV (elbow) */
  A1: [
    { idOrCode: 'diagram-math-0', connectorFromPrev: null },
    { idOrCode: '4170101N', connectorFromPrev: 'straight' },
    { idOrCode: '4170102N', connectorFromPrev: 'straight' },
    { idOrCode: '4170201N', connectorFromPrev: 'straight' },
    { idOrCode: '4170202N', connectorFromPrev: 'elbow' },
  ] as ChainStepSpec[],

  /** Cluster A2 [chain]: Intro Computing Tech -> Math for CS -> Theory of Computation (elbow) */
  A2: [
    { idOrCode: '4170103N', connectorFromPrev: null },
    { idOrCode: '4170104N', connectorFromPrev: 'straight' },
    { idOrCode: '4170211N', connectorFromPrev: 'elbow' },
  ] as ChainStepSpec[],

  /** Cluster A3 [chain]: Physics (1) -> Physics (II) */
  A3: [
    { idOrCode: '4170105N', connectorFromPrev: null },
    { idOrCode: '4170106N', connectorFromPrev: 'straight' },
  ] as ChainStepSpec[],

  /** Cluster A4 singles (no connectors): column 1 vertical pair + column 2 right */
  A4: {
    leftStackCodes: ['4170107N', '4170301N'] as const,
    rightCode: '4170302N' as const,
  },

  /** Cluster B main prerequisite tree rooted at Computer Programming */
  B: {
    code: '4170108N',
    childMode: 'row',
    children: [
      {
        code: '4170203N',
        childMode: 'row',
        children: [
          {
            code: '4170205N',
            childMode: 'row',
            children: [
              { code: '4170213N' },
              {
                code: '4170306N',
                childMode: 'stack',
                children: [{ code: '4170402N' }],
              },
            ],
          },
          {
            code: '4170206N',
            childMode: 'row',
            children: [
              {
                code: '4170303N',
                childMode: 'stack',
                children: [
                  { code: '4170316N' },
                  { code: '4170321N' },
                  { code: '4170404N' },
                  { code: '4170407N' },
                ],
              },
              {
                code: '4170307N',
                childMode: 'stack',
                children: [{ code: '4170310N' }, { code: '4170413N' }],
              },
              { code: '4170319N' },
              { code: '4170320N' },
              { code: '4170406N' },
              { code: '4170408N' },
              { code: '4170411N' },
            ],
          },
          {
            code: '4170208N',
            childMode: 'stack',
            children: [
              { code: '4170311N' },
              { code: '4170401N' },
              { code: '4170405N' },
            ],
          },
          { code: '4170309N' },
          { code: '4170312N' },
          { code: '4170403N' },
        ],
      },
      {
        code: '4170204N',
        childMode: 'row',
        children: [
          {
            code: '4170305N',
            childMode: 'stack',
            children: [{ code: '4170412N' }],
          },
          {
            code: '4170308N',
            childMode: 'stack',
            children: [{ code: '4170414N' }],
          },
        ],
      },
    ],
  } as TreeBranchSpec,

  /** Cluster C Software Engineering tree */
  C: {
    code: '4170207N',
    childMode: 'row',
    children: [
      { code: '4170304N' },
      { code: '4170315N' },
      { code: '4170210N' },
    ],
  } as TreeBranchSpec,

  /** Cluster D Projects chain */
  D: [
    { idOrCode: '4170409N', connectorFromPrev: null },
    { idOrCode: '4170410N', connectorFromPrev: 'straight' },
  ] as ChainStepSpec[],

  /** Cluster E standalone program electives block (2 columns; column 2 aligned with rows 2 & 3) */
  E: {
    column1Codes: ['4170212N', '4170313N', '4170317N'] as const,
    column2Codes: ['4170214N', '4170318N'] as const,
  },

  /** Cluster F University Requirements & Free Electives 4x2 grid */
  F: {
    row1: ['HUM-4-SIMN', 'HUM-3-SIMN', 'diagram-human-rights', 'diagram-free-elective-1'] as const,
    row2: ['HUM-2-SIMN', 'HUM-5-SIMN', 'HUM-6-SIMN', 'diagram-free-elective-2'] as const,
  },
} as const
