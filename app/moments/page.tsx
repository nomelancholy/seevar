import Link from "next/link"
import type { Prisma } from "@prisma/client"
import { prisma } from "@/lib/prisma"
import { getCurrentUser, getIsAdmin } from "@/lib/auth"
import { KakaoAdFit } from "@/components/ads/KakaoAdFit"
import { FilterChips } from "@/components/ui/FilterChips"
import { MomentsBoard, type MomentBoardItem } from "@/components/moments/MomentsBoard"
import { getMatchDetailPath } from "@/lib/match-url"
import { shortNameFromSlug } from "@/lib/team-short-names"
import { formatMatchMinuteForDisplay, formatMomentTimeFromPeriod } from "@/lib/utils/format-match-minute"
import { buildPageMetadata } from "@/lib/site"

export const metadata = buildPageMetadata({
  title: "쟁점 순간 게시판 | SEE VAR",
  description: "팬들이 직접 남긴 K리그 판정 쟁점 순간을 한곳에 모았습니다. 영상과 함께 이의 제기·토론을 확인하세요.",
  path: "/moments",
})

const PAGE_SIZE = 24

const SORT_OPTIONS = [
  { value: "latest", label: "최신순" },
  { value: "hot", label: "이의 제기순" },
  { value: "comments", label: "댓글순" },
] as const
type SortValue = (typeof SORT_OPTIONS)[number]["value"]

const SORT_ORDER: Record<SortValue, Prisma.MomentOrderByWithRelationInput[]> = {
  latest: [{ createdAt: "desc" }],
  hot: [{ seeVarCount: "desc" }, { createdAt: "desc" }],
  comments: [{ commentCount: "desc" }, { createdAt: "desc" }],
}

type Props = {
  searchParams: Promise<{ sort?: string; league?: string; page?: string }>
}

export default async function MomentsBoardPage({ searchParams }: Props) {
  const params = await searchParams
  const sort: SortValue = SORT_OPTIONS.find((option) => option.value === params.sort)?.value ?? "latest"
  const requestedPage = Math.max(1, parseInt(params.page ?? "1", 10) || 1)

  const [currentUser, leagueRows] = await Promise.all([
    getCurrentUser(),
    // 리그 필터는 쟁점 순간이 있는 리그 이름 기준 (연도별 리그 행을 이름으로 묶는다)
    prisma.league.findMany({
      where: { rounds: { some: { matches: { some: { moments: { some: {} } } } } } },
      orderBy: { slug: "asc" },
      select: { slug: true, name: true },
    }),
  ])
  const isAdmin = getIsAdmin(currentUser)
  const leagues = Array.from(new Map(leagueRows.map((league) => [league.slug, league])).values())
  const leagueSlug = leagues.some((league) => league.slug === params.league) ? params.league! : null

  const where: Prisma.MomentWhereInput = leagueSlug
    ? { match: { round: { league: { slug: leagueSlug } } } }
    : {}

  const total = await prisma.moment.count({ where })
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))
  const page = Math.min(requestedPage, totalPages)

  const rows = await prisma.moment.findMany({
    where,
    orderBy: SORT_ORDER[sort],
    skip: (page - 1) * PAGE_SIZE,
    take: PAGE_SIZE,
    include: {
      author: { select: { name: true } },
      match: {
        include: {
          homeTeam: true,
          awayTeam: true,
          round: { include: { league: { include: { season: true } } } },
        },
      },
      comments: {
        where: { parentId: null, status: "VISIBLE" },
        take: 1,
        orderBy: { createdAt: "asc" },
        select: { content: true },
      },
    },
  })

  const moments: MomentBoardItem[] = rows.map((mom, i) => {
    const firstContent = mom.comments[0]?.content
    const firstCommentPreview = firstContent
      ? firstContent.replace(/\s+/g, " ").trim().slice(0, 80) + (firstContent.length > 80 ? "…" : "")
      : undefined
    return {
      rank: (page - 1) * PAGE_SIZE + i + 1,
      momentId: mom.id,
      matchId: mom.matchId,
      league: `${mom.match.round.league.season.year} ${mom.match.round.league.name.toUpperCase()} · R${mom.match.round.number}`,
      homeName: shortNameFromSlug(mom.match.homeTeam.slug),
      awayName: shortNameFromSlug(mom.match.awayTeam.slug),
      homeEmblem: mom.match.homeTeam.emblemPath ?? "",
      awayEmblem: mom.match.awayTeam.emblemPath ?? "",
      time:
        mom.startPeriod != null && mom.startMinuteInPeriod != null
          ? formatMomentTimeFromPeriod(mom.startPeriod, mom.startMinuteInPeriod)
          : mom.startMinute != null
            ? formatMatchMinuteForDisplay(mom.startMinute)
            : (mom.title ?? "—"),
      category: mom.category,
      varCount: mom.seeVarCount,
      commentCount: mom.commentCount,
      firstCommentPreview,
      matchDetailPath: getMatchDetailPath({ roundOrder: mom.match.roundOrder, round: mom.match.round }),
      videoUrl: mom.videoUrl,
      authorName: mom.author?.name ?? null,
      createdAt: mom.createdAt.toISOString(),
    }
  })

  const hrefFor = (next: { sort?: SortValue; league?: string | null; page?: number }) => {
    const query = new URLSearchParams()
    const nextSort = next.sort ?? sort
    const nextLeague = next.league !== undefined ? next.league : leagueSlug
    if (nextSort !== "latest") query.set("sort", nextSort)
    if (nextLeague) query.set("league", nextLeague)
    // 필터를 바꾸면 첫 페이지로
    if (next.page && next.page > 1) query.set("page", String(next.page))
    const qs = query.toString()
    return qs ? `/moments?${qs}` : "/moments"
  }

  return (
    <>
      <KakaoAdFit />
      <main className="py-8 md:py-12">
        <header className="mb-8 md:mb-12">
          <h1 className="text-4xl md:text-6xl font-black italic tracking-tighter uppercase mb-2 md:mb-4">
            쟁점 순간
          </h1>
          <p className="font-mono text-[10px] md:text-sm text-muted-foreground max-w-2xl">
            팬들이 경기마다 직접 남긴 판정 쟁점 순간을 모았습니다. 카드를 누르면 토론과 이의 제기에 참여할 수
            있습니다.
          </p>
        </header>

        <div className="ledger-surface p-3 md:p-4 mb-6 md:mb-8 space-y-3">
          <FilterChips
            label="정렬"
            current={sort}
            options={[...SORT_OPTIONS]}
            hrefFor={(value) => hrefFor({ sort: value as SortValue })}
          />
          {leagues.length > 1 && (
            <FilterChips
              label="리그"
              current={leagueSlug ?? "all"}
              options={[
                { value: "all", label: "전체" },
                ...leagues.map((league) => ({ value: league.slug, label: league.name })),
              ]}
              hrefFor={(value) => hrefFor({ league: value === "all" ? null : value })}
            />
          )}
        </div>

        <p className="mb-4 font-mono text-[10px] md:text-xs text-muted-foreground">
          총 {total.toLocaleString()}건
        </p>

        {moments.length > 0 ? (
          <MomentsBoard moments={moments} isAdmin={isAdmin} />
        ) : (
          <div className="ledger-surface p-8 text-center font-mono text-sm text-muted-foreground">
            아직 등록된 쟁점 순간이 없습니다.
          </div>
        )}

        {totalPages > 1 && (
          <nav className="mt-8 flex items-center justify-center gap-2 font-mono text-xs md:text-sm" aria-label="페이지">
            {page > 1 && (
              <Link href={hrefFor({ page: page - 1 })} className="border border-border bg-card px-3 py-1.5 hover:border-primary">
                이전
              </Link>
            )}
            <span className="px-3 py-1.5 text-muted-foreground tabular-nums">
              {page} / {totalPages}
            </span>
            {page < totalPages && (
              <Link href={hrefFor({ page: page + 1 })} className="border border-border bg-card px-3 py-1.5 hover:border-primary">
                다음
              </Link>
            )}
          </nav>
        )}
      </main>
    </>
  )
}
