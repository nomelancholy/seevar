"use client"

import Link from "next/link"
import { useEffect, useMemo, useRef, useState } from "react"
import { Check, ChevronDown } from "lucide-react"
import type { RefereeRankingRow } from "@/lib/services/referee-rankings"
import { formatRating } from "@/lib/utils/stats"

type SortOption =
  | "RANK"
  | "RANK_ASC"
  | "AVERAGE_DESC"
  | "AVERAGE_ASC"
  | "VOTES_DESC"
  | "MATCHES_DESC"
  | "BALANCED_DESC"
  | "NAME_ASC"

const SORT_OPTIONS: Array<{ value: SortOption; label: string }> = [
  { value: "RANK", label: "순위 높은 순" },
  { value: "RANK_ASC", label: "순위 낮은 순" },
  { value: "AVERAGE_DESC", label: "평균 높은 순" },
  { value: "AVERAGE_ASC", label: "평균 낮은 순" },
  { value: "VOTES_DESC", label: "평가 많은 순" },
  { value: "MATCHES_DESC", label: "경기 많은 순" },
  { value: "BALANCED_DESC", label: "균형 평점 순" },
  { value: "NAME_ASC", label: "이름 순" },
]

type Props = {
  ranked: RefereeRankingRow[]
  unranked: RefereeRankingRow[]
  minVotes: number
  /** 검색 시 이 범위에 평가가 없는 심판도 찾을 수 있도록 전체 심판 목록 */
  allReferees: Array<{ id: string; slug: string; name: string }>
  backPath: string
  emptyMessage: string
}

const byName = (a: { name: string }, b: { name: string }) => a.name.localeCompare(b.name, "ko")
// 값이 없는 심판(해당 시점 평가 없음)은 정렬 방향과 관계없이 뒤로
const desc = (a: number | null, b: number | null) => (b ?? -Infinity) - (a ?? -Infinity)
const asc = (a: number | null, b: number | null) => (a ?? Infinity) - (b ?? Infinity)
const nameMatches = (name: string, q: string) => !q || name.toLowerCase().includes(q)

function sortRows(rows: RefereeRankingRow[], sort: SortOption): RefereeRankingRow[] {
  const sorted = [...rows]
  switch (sort) {
    case "RANK":
      return sorted.sort((a, b) => asc(a.rank, b.rank) || b.adjusted - a.adjusted || byName(a, b))
    case "RANK_ASC":
      return sorted.sort((a, b) => desc(a.rank, b.rank) || a.adjusted - b.adjusted || byName(a, b))
    case "AVERAGE_DESC":
      return sorted.sort((a, b) => b.average - a.average || b.voteCount - a.voteCount || byName(a, b))
    case "AVERAGE_ASC":
      return sorted.sort((a, b) => a.average - b.average || b.voteCount - a.voteCount || byName(a, b))
    case "VOTES_DESC":
      return sorted.sort((a, b) => b.voteCount - a.voteCount || byName(a, b))
    case "MATCHES_DESC":
      return sorted.sort((a, b) => b.ratedMatchCount - a.ratedMatchCount || byName(a, b))
    case "BALANCED_DESC":
      return sorted.sort((a, b) => desc(a.balanced, b.balanced) || byName(a, b))
    case "NAME_ASC":
      return sorted.sort(byName)
  }
}

function SortDropdown({ sort, onChange }: { sort: SortOption; onChange: (sort: SortOption) => void }) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (ref.current && !ref.current.contains(event.target as Node)) setOpen(false)
    }
    document.addEventListener("mousedown", handleClickOutside)
    return () => document.removeEventListener("mousedown", handleClickOutside)
  }, [])

  return (
    <div className="relative w-full md:w-52" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-haspopup="listbox"
        aria-label="정렬 선택"
        className="w-full bg-card border border-border px-4 py-2.5 text-xs md:text-sm font-mono flex items-center justify-between focus:outline-none focus:border-primary hover:bg-muted/50 transition-colors"
      >
        <span>{SORT_OPTIONS.find((option) => option.value === sort)?.label}</span>
        <ChevronDown className={`size-4 transition-transform duration-200 ${open ? "rotate-180" : ""}`} />
      </button>
      {open && (
        <div role="listbox" className="absolute right-0 z-20 w-full mt-1 bg-card border border-border shadow-lg py-1">
          {SORT_OPTIONS.map((option) => (
            <button
              key={option.value}
              type="button"
              role="option"
              aria-selected={sort === option.value}
              onClick={() => {
                onChange(option.value)
                setOpen(false)
              }}
              className={`flex w-full items-center gap-2 px-3 py-2 text-left font-mono text-xs md:text-sm transition-colors hover:bg-muted/80 ${
                sort === option.value ? "text-primary bg-primary/10" : "text-foreground"
              }`}
            >
              <span className="flex w-4 shrink-0 justify-center">
                {sort === option.value && <Check className="size-3" />}
              </span>
              {option.label}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

function RankingTable({ rows, backPath }: { rows: RefereeRankingRow[]; backPath: string }) {
  return (
    <div className="ledger-surface overflow-x-auto">
      <table className="w-full font-mono text-xs md:text-sm">
        <thead>
          <tr className="border-b border-border bg-card/50 text-left text-muted-foreground uppercase tracking-wider">
            <th className="p-3 md:p-4 font-bold w-12 md:w-16">순위</th>
            <th className="p-3 md:p-4 font-bold">심판</th>
            <th className="p-3 md:p-4 font-bold text-right whitespace-nowrap">보정 평점</th>
            <th className="p-3 md:p-4 font-bold text-right">평균</th>
            <th className="p-3 md:p-4 font-bold text-right">평가</th>
            <th className="hidden md:table-cell p-4 font-bold text-right">경기</th>
            <th className="hidden lg:table-cell p-4 font-bold text-right">홈팀 팬</th>
            <th className="hidden lg:table-cell p-4 font-bold text-right">원정팀 팬</th>
            <th className="hidden lg:table-cell p-4 font-bold text-right">제3자 팬</th>
            <th className="hidden md:table-cell p-4 font-bold text-right">균형</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border/50">
          {rows.map((row) => (
            <tr key={row.refereeId} className="hover:bg-white/[0.02]">
              <td className="p-3 md:p-4 font-black italic text-base md:text-lg tabular-nums">
                {row.rank ?? "—"}
              </td>
              <td className="p-3 md:p-4">
                <Link
                  href={`/referees/${row.slug}?back=${encodeURIComponent(backPath)}`}
                  className="font-bold text-foreground hover:text-primary transition-colors whitespace-nowrap"
                >
                  {row.name}
                </Link>
              </td>
              <td className="p-3 md:p-4 text-right font-black tabular-nums text-primary">
                {row.rank != null ? row.adjusted.toFixed(2) : "—"}
              </td>
              <td className="p-3 md:p-4 text-right font-bold tabular-nums">{row.average.toFixed(1)}</td>
              <td className="p-3 md:p-4 text-right tabular-nums text-muted-foreground whitespace-nowrap">
                {row.voteCount.toLocaleString()}건
              </td>
              <td className="hidden md:table-cell p-4 text-right tabular-nums text-muted-foreground">
                {row.ratedMatchCount}
              </td>
              <td className="hidden lg:table-cell p-4 text-right tabular-nums text-muted-foreground">
                {formatRating(row.homeAvg)}
              </td>
              <td className="hidden lg:table-cell p-4 text-right tabular-nums text-muted-foreground">
                {formatRating(row.awayAvg)}
              </td>
              <td className="hidden lg:table-cell p-4 text-right tabular-nums text-muted-foreground">
                {formatRating(row.neutralAvg)}
              </td>
              <td className="hidden md:table-cell p-4 text-right tabular-nums">
                {formatRating(row.balanced)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export function RefereeRankingBoard({ ranked, unranked, minVotes, allReferees, backPath, emptyMessage }: Props) {
  const [query, setQuery] = useState("")
  const [sort, setSort] = useState<SortOption>("RANK")

  const q = query.trim().toLowerCase()

  const rankedRows = useMemo(() => sortRows(ranked.filter((row) => nameMatches(row.name, q)), sort), [ranked, sort, q])
  const unrankedRows = useMemo(
    () => sortRows(unranked.filter((row) => nameMatches(row.name, q)), sort),
    [unranked, sort, q]
  )
  // 이 범위에 평가가 없는 심판은 검색할 때만 보여준다
  const unratedMatches = useMemo(() => {
    if (!q) return []
    const rated = new Set([...ranked, ...unranked].map((row) => row.refereeId))
    return allReferees.filter((referee) => !rated.has(referee.id) && nameMatches(referee.name, q)).sort(byName)
  }, [allReferees, ranked, unranked, q])

  const noResults = q && rankedRows.length === 0 && unrankedRows.length === 0 && unratedMatches.length === 0

  return (
    <>
      <div className="mb-4 md:mb-6 flex flex-col md:flex-row md:items-end justify-between gap-3">
        <div className="w-full max-w-md">
          <label htmlFor="referee-search" className="font-mono text-xs md:text-sm text-muted-foreground uppercase block mb-2">
            심판 검색
          </label>
          <input
            id="referee-search"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="심판 이름 입력..."
            className="w-full bg-card border border-border px-4 py-2.5 text-xs md:text-sm font-mono focus:outline-none focus:border-primary placeholder:text-muted-foreground"
          />
        </div>
        <SortDropdown sort={sort} onChange={setSort} />
      </div>

      {noResults ? (
        <div className="ledger-surface p-8 text-center font-mono text-sm text-muted-foreground">
          검색 결과가 없습니다.
        </div>
      ) : rankedRows.length > 0 ? (
        <RankingTable rows={rankedRows} backPath={backPath} />
      ) : !q ? (
        <div className="ledger-surface p-8 text-center font-mono text-sm text-muted-foreground">{emptyMessage}</div>
      ) : null}

      {unrankedRows.length > 0 && (
        <section className="mt-8 md:mt-12">
          <h2 className="text-xl md:text-2xl font-black italic tracking-tighter uppercase mb-2">표본 부족</h2>
          <p className="font-mono text-[10px] md:text-xs text-muted-foreground mb-4">
            평가가 {minVotes}건 미만이라 순위에서 제외한 심판입니다.
          </p>
          <RankingTable rows={unrankedRows} backPath={backPath} />
        </section>
      )}

      {unratedMatches.length > 0 && (
        <section className="mt-8 md:mt-12">
          <h2 className="text-xl md:text-2xl font-black italic tracking-tighter uppercase mb-2">평가 없음</h2>
          <p className="font-mono text-[10px] md:text-xs text-muted-foreground mb-4">
            선택한 범위에 평가가 없는 심판입니다. 이름을 누르면 전체 기록을 볼 수 있습니다.
          </p>
          <div className="flex flex-wrap gap-2">
            {unratedMatches.map((referee) => (
              <Link
                key={referee.id}
                href={`/referees/${referee.slug}?back=${encodeURIComponent(backPath)}`}
                className="border border-border bg-card px-3 py-1.5 font-mono text-xs md:text-sm font-bold hover:border-primary hover:text-primary transition-colors"
              >
                {referee.name}
              </Link>
            ))}
          </div>
        </section>
      )}
    </>
  )
}
