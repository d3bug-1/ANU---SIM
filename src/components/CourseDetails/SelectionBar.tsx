import { X } from 'lucide-react'
import { CATEGORY_VISUAL_STYLES, getCategoryLabel } from '../../data/curriculumDiagram'
import type { CourseRecord } from '../../types/curriculum'

interface SelectionBarProps {
  course: CourseRecord | null
  prerequisites: CourseRecord[]
  dependents: CourseRecord[]
  reducedMotion: boolean
  onSelectCourse: (courseId: string) => void
  onClose: () => void
}

export function SelectionBar({
  course,
  prerequisites,
  dependents,
  reducedMotion,
  onSelectCourse,
  onClose,
}: SelectionBarProps) {
  const categoryLabel = course ? getCategoryLabel(course.category) : ''
  const swatchClass = course?.category
    ? CATEGORY_VISUAL_STYLES[course.category].compactStripe
    : course?.type === 'Core'
      ? 'bg-[#2468ed]'
      : 'border border-[#7c97b8] bg-transparent'

  const announcement = course
    ? `Selected ${course.title}, ${course.code}, ${course.creditHours} credit hours, ${categoryLabel}. ${
        prerequisites.length === 0
          ? 'No prerequisites.'
          : `Requires ${prerequisites.map((p) => p.title).join(', ')}.`
      }${
        dependents.length > 0
          ? ` Unlocks ${dependents.map((d) => d.title).join(', ')}.`
          : ''
      }`
    : ''

  return (
    <>
      <div aria-live="polite" aria-atomic="true" className="sr-only">
        {announcement}
      </div>

      {course && (
        <aside
          aria-label={`Selected course details for ${course.title}`}
          onClick={(e) => e.stopPropagation()}
          style={{ bottom: 'calc(24px + env(safe-area-inset-bottom, 0px))' }}
          className={`fixed inset-x-4 z-35 mx-auto max-h-[42vh] max-w-[780px] overflow-y-auto sleek-scroll rounded-2xl border border-slate-300/18 bg-[#090f1d]/92 px-4 py-3 shadow-[0_18px_48px_rgba(0,0,0,0.6)] backdrop-blur-md transition-opacity sm:max-h-none sm:px-5 sm:py-3.5 ${
            reducedMotion ? 'duration-0' : 'duration-150'
          }`}
        >
          {/* Compact header: Course title + code + credits + category + Close */}
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
                <h3 className="text-[14.5px] font-medium text-[#eef2f7] sm:text-[15px]">
                  {course.title}
                </h3>
                <span className="font-mono-code text-[11px] text-[#94a3b8]">{course.code}</span>
                <span className="font-mono-code text-[11px] text-[#94a3b8]">
                  {course.creditHours} cr
                </span>
                <span className="inline-flex items-center gap-1.5 text-[11px] text-[#a8b6c8]">
                  <span
                    aria-hidden="true"
                    className={`h-2.5 w-1.5 rounded-[1px] ${swatchClass}`}
                  />
                  {categoryLabel}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Clear selected course"
              className="shrink-0 cursor-pointer rounded-lg p-1.5 text-[#94a3b8] transition-colors duration-150 [@media(hover:hover)]:hover:bg-white/[0.06] [@media(hover:hover)]:hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5c94ff]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Lineage chips: Requires & Unlocks from JSON */}
          <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-white/[0.08] pt-2.5 text-xs">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="mr-1 text-[10.5px] font-medium tracking-[0.12em] text-[#94a3b8] uppercase">
                Requires
              </span>
              {prerequisites.length === 0 ? (
                <span className="text-xs text-[#9aa7b8]">No prerequisites</span>
              ) : (
                prerequisites.map((prereq) => (
                  <button
                    key={prereq.id}
                    type="button"
                    onClick={() => onSelectCourse(prereq.id)}
                    className="cursor-pointer rounded-md border border-[#5c94ff]/40 bg-[#2468ed]/14 px-2 py-1 text-[11.5px] font-medium text-[#b7d1ff] transition-colors duration-150 [@media(hover:hover)]:hover:border-[#5c94ff]/80 [@media(hover:hover)]:hover:bg-[#2468ed]/26 [@media(hover:hover)]:hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5c94ff]"
                  >
                    {prereq.title}
                  </button>
                ))
              )}
            </div>

            {dependents.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="mr-1 text-[10.5px] font-medium tracking-[0.12em] text-[#94a3b8] uppercase">
                  Unlocks
                </span>
                {dependents.map((dep) => (
                  <button
                    key={dep.id}
                    type="button"
                    onClick={() => onSelectCourse(dep.id)}
                    className="cursor-pointer rounded-md border border-white/[0.12] bg-white/[0.04] px-2 py-1 text-[11.5px] font-medium text-slate-200 transition-colors duration-150 [@media(hover:hover)]:hover:border-white/[0.28] [@media(hover:hover)]:hover:bg-white/[0.09] [@media(hover:hover)]:hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5c94ff]"
                  >
                    {dep.title}
                  </button>
                ))}
              </div>
            )}
          </div>
        </aside>
      )}
    </>
  )
}
