import { memo } from 'react'
import {
  CATEGORY_VISUAL_STYLES,
  getCategoryLabel,
  type DiagramOnlyNodeConfig,
} from '../../data/curriculumDiagram'
import type { CourseRecord, DiagramCategory } from '../../types/curriculum'

export type NodeRelation = 'selected' | 'prerequisite' | 'dependent' | 'default'

export interface CourseNodeProps {
  course: CourseRecord
  variant: 'diagram' | 'outline'
  relation: NodeRelation
  isDimmed: boolean
  isRevealed: boolean
  revealDelayMs: number
  reducedMotion: boolean
  tabIndex: number
  registerButtonRef: (courseId: string, el: HTMLButtonElement | null) => void
  onSelect: (courseId: string) => void
  onHoverStart: (courseId: string, pointerType: string) => void
  onHoverEnd: (pointerType: string) => void
  onKeyDown: (courseId: string, event: React.KeyboardEvent<HTMLButtonElement>) => void
}

function getCategoryForCourse(course: CourseRecord): DiagramCategory {
  if (course.category) return course.category
  return course.type === 'Core' ? 'program-mandatory' : 'program-elective'
}

export const CourseNode = memo(function CourseNode({
  course,
  variant,
  relation,
  isDimmed,
  isRevealed,
  revealDelayMs,
  reducedMotion,
  tabIndex,
  registerButtonRef,
  onSelect,
  onHoverStart,
  onHoverEnd,
  onKeyDown,
}: CourseNodeProps) {
  const category = getCategoryForCourse(course)
  const catStyle = CATEGORY_VISUAL_STYLES[category]

  const surfaceClass =
    relation === 'selected'
      ? 'border-[#5c94ff] bg-[#112244]/95'
      : relation === 'prerequisite'
        ? 'border-[#5c94ff]/75 bg-[#0d1a35]/90'
        : relation === 'dependent'
          ? 'border-[#8faed4]/65 bg-[#0d1728]/90'
          : `${catStyle.restSurface} ${catStyle.hoverSurface}`

  const targetOpacity = !isRevealed ? 'opacity-0' : isDimmed ? 'opacity-25' : 'opacity-100'
  const durationClass = reducedMotion
    ? 'duration-0'
    : isDimmed || relation !== 'default'
      ? 'duration-150'
      : 'duration-200'

  const categoryLabel = getCategoryLabel(category)
  const isDiagram = variant === 'diagram'

  return (
    <button
      ref={(el) => registerButtonRef(course.id, el)}
      type="button"
      data-course-id={course.id}
      data-diagram-node-id={course.id}
      tabIndex={tabIndex}
      onClick={(e) => {
        e.stopPropagation()
        onSelect(course.id)
      }}
      onPointerEnter={(e) => onHoverStart(course.id, e.pointerType)}
      onPointerLeave={(e) => onHoverEnd(e.pointerType)}
      onKeyDown={(e) => onKeyDown(course.id, e)}
      style={{
        transitionDelay: reducedMotion || isRevealed ? '0ms' : `${revealDelayMs}ms`,
      }}
      aria-pressed={relation === 'selected'}
      aria-label={`${course.title}, ${course.code}, ${course.creditHours} credit hours, ${categoryLabel}`}
      className={`group relative flex w-full cursor-pointer items-stretch overflow-hidden rounded-[8px] border text-left transition-[opacity,border-color,background-color] ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5c94ff] focus-visible:ring-offset-2 focus-visible:ring-offset-[#06090f] ${
        isDiagram ? 'h-full min-h-[44px]' : 'min-h-[48px]'
      } ${durationClass} ${surfaceClass} ${targetOpacity}`}
    >
      {/* Wide canvas variant rotated credit-hours left badge */}
      {isDiagram && (
        <span
          aria-hidden="true"
          className={`diagram-wide-badge w-[17px] shrink-0 items-center justify-center px-0.5 py-1 text-[9px] leading-none whitespace-nowrap transition-colors duration-150 ${catStyle.wideBadge}`}
        >
          {course.creditHours} Hours
        </span>
      )}

      {/* Compact canvas & outline variant left category bar (filled vs hollow-outlined) */}
      <span
        aria-hidden="true"
        className={`${
          isDiagram ? 'diagram-compact-stripe w-[3px] my-[4px] ml-[3px]' : 'flex w-[4px] my-[5px] ml-[4px]'
        } shrink-0 rounded-[2px] ${catStyle.compactStripe}`}
      />

      {/* Body */}
      <span
        data-body-el="true"
        className={`flex min-w-0 flex-1 flex-col self-center justify-center ${
          isDiagram ? 'pl-[4px] pr-[3px] py-[4px]' : 'px-2.5 py-2'
        }`}
      >
        <span
          data-title-el="true"
          className={`font-semibold text-[#eef2f7] [overflow-wrap:normal] [word-break:normal] ${
            isDiagram ? 'diagram-node-title' : 'text-[13px] leading-snug sm:text-[13.5px]'
          }`}
        >
          {course.title}
        </span>

        <span
          className={`font-mono-code mt-[2px] flex items-center gap-1 whitespace-nowrap text-[#94a3b8] ${
            isDiagram ? 'diagram-node-meta' : 'text-[10.5px] leading-tight'
          }`}
        >
          <span>{course.code}</span>
          <span
            aria-hidden="true"
            className={isDiagram ? 'diagram-compact-hours text-[#8fa0b5]' : 'text-[#8fa0b5]'}
          >
            · {course.creditHours}h
          </span>
        </span>
      </span>
    </button>
  )
})

interface DiagramOnlyNodeCardProps {
  node: DiagramOnlyNodeConfig
  variant: 'diagram' | 'outline'
  isDimmed: boolean
  isRevealed: boolean
  revealDelayMs: number
  reducedMotion: boolean
}

/**
 * Renders non-catalog reference boxes present on the official diagram (Math. 0, Human Rights,
 * Free Elective placeholders). Excluded from interactive course counts and JSON catalog state.
 */
export const DiagramOnlyNodeCard = memo(function DiagramOnlyNodeCard({
  node,
  variant,
  isDimmed,
  isRevealed,
  revealDelayMs,
  reducedMotion,
}: DiagramOnlyNodeCardProps) {
  const catStyle = CATEGORY_VISUAL_STYLES[node.category]
  const isDiagram = variant === 'diagram'
  const categoryLabel = getCategoryLabel(node.category)

  const borderClass = node.dashedBorder
    ? 'border-[1.5px] border-dashed border-[#d16060]/80 bg-[#120b0d]/72'
    : `border ${catStyle.restSurface}`

  const targetOpacity = !isRevealed ? 'opacity-0' : isDimmed ? 'opacity-25' : 'opacity-100'
  const durationClass = reducedMotion ? 'duration-0' : 'duration-200'

  return (
    <div
      role="note"
      data-diagram-node-id={node.id}
      style={{
        transitionDelay: reducedMotion || isRevealed ? '0ms' : `${revealDelayMs}ms`,
      }}
      aria-label={`${node.title}, ${node.creditHours} hours, ${categoryLabel}, reference node from official diagram (not in course catalog)`}
      className={`relative flex w-full select-none items-stretch overflow-hidden rounded-[8px] text-left transition-opacity ease-out ${
        isDiagram ? 'h-full min-h-[44px]' : 'min-h-[46px]'
      } ${durationClass} ${borderClass} ${targetOpacity}`}
    >
      {isDiagram && (
        <span
          aria-hidden="true"
          className={`diagram-wide-badge w-[17px] shrink-0 items-center justify-center px-0.5 py-1 text-[9px] leading-none whitespace-nowrap ${catStyle.wideBadge}`}
        >
          {node.creditHours} Hours
        </span>
      )}

      <span
        aria-hidden="true"
        className={`${
          isDiagram ? 'diagram-compact-stripe w-[3px] my-[4px] ml-[3px]' : 'flex w-[4px] my-[5px] ml-[4px]'
        } shrink-0 rounded-[2px] ${catStyle.compactStripe}`}
      />

      <span
        data-body-el="true"
        className={`flex min-w-0 flex-1 flex-col self-center justify-center ${
          isDiagram ? 'pl-[4px] pr-[3px] py-[4px]' : 'px-2.5 py-2'
        }`}
      >
        <span
          data-title-el="true"
          className={`font-semibold text-[#dbe4f0] ${
            isDiagram ? 'diagram-node-title' : 'text-[13px] leading-snug sm:text-[13.5px]'
          }`}
        >
          {node.title}
        </span>
        <span
          className={`font-mono-code mt-[2px] whitespace-nowrap text-[#8898ad] ${
            isDiagram ? 'diagram-node-meta' : 'text-[10.5px] leading-tight'
          }`}
        >
          Diagram · {node.creditHours}h
        </span>
      </span>
    </div>
  )
})
