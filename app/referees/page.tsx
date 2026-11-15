import { unstable_cache } from "next/cache"
import { prisma } from "@/lib/prisma"
import { KakaoAdFit } from "@/components/ads/KakaoAdFit"
import { FilterChips } from "@/components/ui/FilterChips"
import { RefereeRankingBoard } from "@/components/referees/RefereeRankingBoard"
import { buildRefereeRankings } from "@/lib/services/referee-rankings"
import { buildPageMetadata } from "@/lib/site"
import { SEASON_MIN_VOTES } from "@/lib/utils/stats"
import type { RefereeRole } from "@prisma/client"

export const metadata = buildPageMetadata({
  title: "심판 정보 · 시즌 심판 랭킹 | SEE VAR",
  description:
    "팬 평가로 본 K리그 시즌 심판 랭킹. 평가 수를 반영한 보정 평점과 홈·원정·제3자 팬 시점별 평점, 심판 검색을 제공합니다.",
  path: "/referees",
})

type Props = {
  searchParams: Promise<{ year?: string; league?: string; role?: string }>
}

type RoleFilter = RefereeRole | "ALL"

const ROLE_TABS: Array<{ value: RoleFilter; label: string }> = [
  { value: "ALL", label: "전체" },
  { value: "MAIN", label: "주심" },
  { value: "ASSISTANT", label: "부심" },
  { value: "WAITING", label: "대기심" },
  { value: "VAR", label: "VAR" },
]

function getRankingsCached(year: number, leagueSlug: string | null, role: RoleFilter) {
  return unstable_cache(
    async () => {
      const reviews = await prisma.refereeReview.findMany({
        where: {
          status: "VISIBLE",
          ...(role === "ALL" ? {} : { role }),
          match: {
            round: {
              league: {
                season: { year },
                ...(leagueSlug ? { slug: leagueSlug } : {}),
              },
            },
          },
        },
        select: {
          rating: true,
          fanTeamId: true,
          matchId: true,
          referee: { select: { id: true, slug: true, name: true } },
          match: { select: { homeTeamId: true, awayTeamId: true } },
        },
      })
      return buildRefereeRankings(
        reviews.map((review) => ({
          refereeId: review.referee.id,
          refereeSlug: review.referee.slug,
          refereeName: review.referee.name,
          matchId: review.matchId,
          rating: review.rating,
          fanTeamId: review.fanTeamId,
          homeTeamId: review.match.homeTeamId,
          awayTeamId: review.match.awayTeamId,
        }))
      )
    },
    ["referee-rankings", String(year), leagueSlug ?? "all", role],
    { revalidate: 300, tags: ["referee-rankings"] }
  )()
}

export default async function RefereesPage({ searchParams }: Props) {
  const { year: yearParam, league: leagueParam, role: roleParam } = await searchParams

  const [seasons, allReferees] = await Promise.all([
    prisma.season.findMany({
      where: { leagues: { some: {} } },
      orderBy: { year: "desc" },
      select: { year: true, leagues: { orderBy: { slug: "asc" }, select: { slug: true, name: true } } },
    }),
    prisma.referee.findMany({ orderBy: { name: "asc" }, select: { id: true, slug: true, name: true } }),
  ])

  const requestedYear = yearParam ? parseInt(yearParam, 10) : NaN
  const season = seasons.find((item) => item.year === requestedYear) ?? seasons[0] ?? null
  const leagues = season?.leagues ?? []
  const leagueSlug = leagues.some((league) => league.slug === leagueParam) ? leagueParam! : null
  const role = ROLE_TABS.find((tab) => tab.value === roleParam)?.value ?? "ALL"

  const hrefFor = (next: { year?: number; league?: string | null; role?: RoleFilter }) => {
    const params = new URLSearchParams()
    const nextYear = next.year ?? season?.year
    // 연도를 바꾸면 그 시즌에 없는 리그일 수 있으므로 리그 필터는 초기화
    const nextLeague = next.year != null ? null : next.league !== undefined ? next.league : leagueSlug
    const nextRole = next.role ?? role
    if (nextYear != null) params.set("year", String(nextYear))
    if (nextLeague) params.set("league", nextLeague)
    if (nextRole !== "ALL") params.set("role", nextRole)
    return `/referees?${params.toString()}`
  }

  const rankings = season ? await getRankingsCached(season.year, leagueSlug, role) : null
  const backPath = hrefFor({})
  const roleLabel = role === "ALL" ? "전체 역할" : (ROLE_TABS.find((tab) => tab.value === role)?.label ?? role)

  return (
    <>
      <KakaoAdFit />
      <main className="py-8 md:py-12">
        <header className="mb-8 md:mb-12">
          <h1 className="text-4xl md:text-6xl font-black italic tracking-tighter uppercase mb-2 md:mb-4">
            시즌 심판 랭킹
          </h1>
          <p className="font-mono text-[10px] md:text-sm text-muted-foreground max-w-2xl">
            한 시즌 동안 팬들이 남긴 평가를 모아 본 심판 순위입니다. 한두 명의 평가로 순위가 뒤바뀌지
            않도록 평가 수를 반영해 보정합니다. 심판 이름을 누르면 상세 기록을 볼 수 있습니다.
          </p>
        </header>

        {!season ? (
          <p className="font-mono text-muted-foreground">등록된 시즌이 없습니다.</p>
        ) : (
          <>
            <div className="ledger-surface p-3 md:p-4 mb-6 md:mb-8 space-y-3">
              <FilterChips
                label="연도"
                current={String(season.year)}
                options={seasons.map((item) => ({ value: String(item.year), label: `${item.year}` }))}
                hrefFor={(value) => hrefFor({ year: parseInt(value, 10) })}
              />
              <FilterChips
                label="리그"
                current={leagueSlug ?? "all"}
                options={[
                  { value: "all", label: "전체" },
                  ...leagues.map((league) => ({ value: league.slug, label: league.name })),
                ]}
                hrefFor={(value) => hrefFor({ league: value === "all" ? null : value })}
              />
              <FilterChips
                label="역할"
                current={role}
                options={ROLE_TABS}
                hrefFor={(value) => hrefFor({ role: value as RoleFilter })}
              />
            </div>

            <RefereeRankingBoard
              ranked={rankings?.ranked ?? []}
              unranked={rankings?.unranked ?? []}
              minVotes={rankings?.minVotes ?? SEASON_MIN_VOTES}
              allReferees={allReferees}
              backPath={backPath}
              emptyMessage={`아직 순위를 매길 만큼 평가가 모이지 않았습니다. (${roleLabel} 기준 평가 ${SEASON_MIN_VOTES}건 이상부터 순위에 포함됩니다.)`}
            />

            {rankings && (
              <div className="mt-4 space-y-1 font-mono text-[10px] md:text-xs text-muted-foreground leading-relaxed">
                <p>
                  · 보정 평점: 평가 수가 적을수록 이 범위의 전체 평균({rankings.priorMean.toFixed(2)}점) 쪽으로
                  당겨 계산한 순위용 점수입니다. 평가가 쌓일수록 실제 평균에 가까워집니다.
                </p>
                <p>
                  · 균형: 홈팀·원정팀·제3자 팬 평균을 같은 비중으로 합친 값입니다. 한쪽 팬이 몰려 평가한
                  경기의 쏠림을 덜어냅니다.
                </p>
                <p>
                  · 역할 &lsquo;전체&rsquo;는 주심·부심·대기심·VAR로 받은 평가를 모두 합쳐 집계합니다.
                </p>
                <p>
                  · 숨김 처리된 평가는 제외하며, 평가 {rankings.minVotes}건 이상인 심판만 순위에 포함합니다.
                  (집계 평가 {rankings.totalVotes.toLocaleString()}건)
                </p>
              </div>
            )}
          </>
        )}
      </main>
    </>
  )
}
