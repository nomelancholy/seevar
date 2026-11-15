import Link from "next/link"

/** 링크 기반 필터 칩 한 줄 (선택 상태는 URL 쿼리로 유지) */
export function FilterChips({
  label,
  options,
  current,
  hrefFor,
}: {
  label: string
  options: Array<{ value: string; label: string }>
  current: string
  hrefFor: (value: string) => string
}) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="w-10 shrink-0 font-mono text-[10px] md:text-xs text-muted-foreground uppercase tracking-wider">
        {label}
      </span>
      {options.map((option) => (
        <Link
          key={option.value}
          href={hrefFor(option.value)}
          scroll={false}
          aria-current={option.value === current ? "true" : undefined}
          className={`border px-3 py-1.5 font-mono text-xs md:text-sm font-bold transition-colors ${
            option.value === current
              ? "border-primary bg-primary text-primary-foreground"
              : "border-border bg-card text-muted-foreground hover:border-primary hover:text-foreground"
          }`}
        >
          {option.label}
        </Link>
      ))}
    </div>
  )
}
