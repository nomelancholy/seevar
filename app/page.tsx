import { getRoundStageLabel } from "@/lib/round-label"
import { unstable_cache } from "next/cache"
import { getServerSession } from "next-auth"
import { prisma } from "@/lib/prisma"
import { authOptions } from "@/lib/auth-options"
import { shortNameFromSlug } from "@/lib/team-short-names"
import { getMatchDetailPath, getMatchDetailPathWithBack, type MatchForPath } from "@/lib/match-url"
import { formatMatchMinuteForDisplay, formatMomentTimeFromPeriod } from "@/lib/utils/format-match-minute"
import { HotMomentsSection } from "@/components/home/HotMomentsSection"
import { LeagueMatchesSection } from "@/components/home/LeagueMatchesSection"
import { RoundRefereeBestWorstSection } from "@/components/home/RoundRefereeBestWorstSection"
import { HomeEmptyState } from "@/components/home/HomeEmptyState"
import { KakaoAdFit } from "@/components/ads/KakaoAdFit"
import {
  buildRoundRefereeHighlights,
  type RoundRefereeCard,
  type RoundRefereeStat,
} from "@/lib/services/round-referee-highlights"

type RoundWithMatches = Awaited<
  ReturnType<
    typeof prisma.round.findMany<{
      where: { isFocus: true }
      include: {
        league: { include: { season: true } }
        matches: {
          include: {
            homeTeam: true
            awayTeam: true
            matchReferees: {
              include: { referee: true }
            }
            round: { include: { league: { include: { season: true } } } }
          }
          orderBy: [{ playedAt: "asc" }, { roundOrder: "asc" }]
        }
      }
    }>
  >
>[number] | null

type RefFeedback = {
  id: string
  userName: string
  userHandle?: string | null
  userImage: string | null
  teamName: string | null
  teamSlug: string | null
  teamEmblem: string | null
  likeCount: number
  likedByMe: boolean
  replies: {
    id: string
    content: string
    userName: string
    userHandle: string | null
  }[]
  comment: string
  matchLabel: string
  /** 이 한줄평 작성자가 부여한 평점 (1~5) */
  rating: number
}

type RoundHighlight = {
  leagueName: string
  roundNumber: number
  roundLabel: string | null
  bestByRole: Partial<Record<string, RoundRefereeCard<RefFeedback>>>
  worstByRole: Partial<Record<string, RoundRefereeCard<RefFeedback>>>
  allRoundReferees: RoundRefereeStat[]
  youtubeEmbedUrl: string | null
  instagramEmbedUrl: string | null
}

const getFocusRoundsCached = unstable_cache(
  async () =>
    prisma.round.findMany({
      where: { isFocus: true },
      include: {
        league: { include: { season: true } },
        matches: {
          include: {
            homeTeam: true,
            awayTeam: true,
            matchReferees: {
              include: { referee: true },
            },
            round: { include: { league: { include: { season: true } } } },
          },
          orderBy: { playedAt: "asc" },
        },
      },
    }),
  ["home-focus-rounds"],
  { revalidate: 60, tags: ["focus-rounds"] },
)

export default async function HomePage() {
  const sessionPromise = getServerSession(authOptions)
  // 메인에는 isFocus === true 인 라운드만 표시 (없으면 Focus Round 섹션 비표시)
  let k1Round1: RoundWithMatches = null
  let k2Round1: RoundWithMatches = null
  try {
    const focusRounds = await getFocusRoundsCached()
    // K리그1/2 슬러그: kleague1, k-league1 등 모두 허용
    const k1Slugs = ["kleague1", "k-league1", "k-league-1"]
    const k2Slugs = ["kleague2", "k-league2", "k-league-2"]
    k1Round1 = focusRounds.find((r) => k1Slugs.includes(r.league.slug)) ?? null
    k2Round1 = focusRounds.find((r) => k2Slugs.includes(r.league.slug)) ?? null
  } catch (e: unknown) {
    const err = e as { code?: string }
    if (err?.code === "P2022") {
      // DB에 아직 seasonId/isFocus 컬럼이 없으면 라운드 조회 불가 → null 유지, 메인에 Focus Round 미표시
      k1Round1 = null
      k2Round1 = null
    } else {
      throw e
    }
  }

  const focusMatchIds = [
    ...(k1Round1?.matches?.map((m) => m.id) ?? []),
    ...(k2Round1?.matches?.map((m) => m.id) ?? []),
  ]
  const currentUserId = (await sessionPromise)?.user?.id ?? null
  const myReviewRows =
    currentUserId && focusMatchIds.length > 0
      ? await prisma.refereeReview.findMany({
          where: {
            userId: currentUserId,
            matchId: { in: focusMatchIds },
            status: { in: ["VISIBLE", "HIDDEN"] },
          },
          select: {
            id: true,
            matchId: true,
            refereeId: true,
            role: true,
            rating: true,
            comment: true,
            status: true,
          },
        })
      : []
  const myReviewsByMatch = new Map<string, typeof myReviewRows>()
  for (const review of myReviewRows) {
    const reviews = myReviewsByMatch.get(review.matchId)
    if (reviews) reviews.push(review)
    else myReviewsByMatch.set(review.matchId, [review])
  }

  const toCard = (m: {
    id: string
    playedAt: Date | null
    venue: string | null
    roundOrder: number
    scoreHome: number | null
    scoreAway: number | null
    status: string
    round: { slug: string; league: { slug: string; season: { year: number } } }
    homeTeam: { id: string; slug: string | null; emblemPath: string | null }
    awayTeam: { id: string; slug: string | null; emblemPath: string | null }
    matchReferees: Array<{
      id: string
      role: string
      referee: { id: string; name: string; slug: string }
    }>
  }) => {
    const d = m.playedAt ? new Date(m.playedAt) : null
    const tz = "Asia/Seoul"
    const dateStr = d
      ? new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" })
        .format(d)
        .replace(/-/g, "/")
      : ""
    const timeStr = d
      ? new Intl.DateTimeFormat("ko-KR", { timeZone: tz, hour: "2-digit", minute: "2-digit", hour12: false }).format(d)
      : ""
    return {
      id: m.id,
      matchPath: getMatchDetailPathWithBack(m, "/"),
      date: dateStr,
      timeStr,
      venue: m.venue ?? "",
      homeName: shortNameFromSlug(m.homeTeam.slug),
      awayName: shortNameFromSlug(m.awayTeam.slug),
      homeEmblem: m.homeTeam.emblemPath ?? "",
      awayEmblem: m.awayTeam.emblemPath ?? "",
      scoreHome: m.scoreHome ?? null,
      scoreAway: m.scoreAway ?? null,
      status: m.status,
      homeTeamId: m.homeTeam.id,
      awayTeamId: m.awayTeam.id,
      myReviews: (myReviewsByMatch.get(m.id) ?? []).map((review) => ({
        id: review.id,
        refereeId: review.refereeId,
        role: review.role,
        rating: review.rating,
        comment: review.comment,
        status: review.status,
      })),
      matchReferees: m.matchReferees.map((assignment) => ({
        id: assignment.id,
        role: assignment.role,
        referee: {
          id: assignment.referee.id,
          name: assignment.referee.name,
          slug: assignment.referee.slug,
        },
      })),
    }
  }

  const k1Matches = k1Round1?.matches?.map(toCard) ?? []
  const k2Matches = k2Round1?.matches?.map(toCard) ?? []
  // 포커스 라운드가 DB에 설정되어 있으면 표시 (경기 개수와 무관)
  const hasFocusRound = k1Round1 !== null || k2Round1 !== null

  const getYouTubeEmbedUrl = (url: string | null | undefined) => {
    if (!url) return null
    try {
      const u = new URL(url)
      let id: string | null = null
      if (u.hostname.includes("youtu.be")) {
        id = u.pathname.replace("/", "")
      } else if (u.hostname.includes("youtube.com")) {
        id = u.searchParams.get("v") || u.pathname.split("/").filter(Boolean).at(-1) || null
      }
      if (!id) return null
      return `https://www.youtube.com/embed/${id}`
    } catch {
      return null
    }
  }

  const getInstagramEmbedUrl = (url: string | null | undefined) => {
    if (!url) return null
    try {
      const u = new URL(url)
      const parts = u.pathname.split("/").filter(Boolean)
      if (parts.length < 2) return null
      const type = parts[0] // p, reel, tv 등
      const code = parts[1]
      if (!code) return null
      return `https://www.instagram.com/${type}/${code}/embed/`
    } catch {
      return null
    }
  }

  async function buildHighlight(round: RoundWithMatches | null): Promise<RoundHighlight | null> {
    if (!round) return null

    const reviews = await prisma.refereeReview.findMany({
      where: {
        status: "VISIBLE",
        match: {
          roundId: round.id,
        },
      },
      include: {
        referee: true,
        match: {
          include: {
            homeTeam: true,
            awayTeam: true,
            round: { include: { league: { include: { season: true } } } },
          },
        },
        fanTeam: {
          select: { name: true, slug: true, emblemPath: true },
        },
        user: {
          select: { name: true, image: true, handle: true },
        },
        reactions: {
          select: { type: true, userId: true },
        },
        replies: {
          orderBy: { createdAt: "asc" },
          select: {
            id: true,
            content: true,
            user: { select: { name: true, handle: true } },
          },
        },
      },
    })

    const { bestByRole, worstByRole, allRoundReferees } = buildRoundRefereeHighlights<RefFeedback>(
      reviews.map((r) => {
        const homeName = r.match.homeTeam.name
        const awayName = r.match.awayTeam.name
        return {
          refereeId: r.refereeId,
          refereeSlug: r.referee.slug,
          refereeName: r.referee.name,
          role: r.role,
          matchId: r.matchId,
          rating: r.rating,
          fanTeamId: r.fanTeamId,
          homeTeamId: r.match.homeTeamId,
          awayTeamId: r.match.awayTeamId,
          matchForDisplay: {
            homeName,
            awayName,
            matchPath:
              getMatchDetailPathWithBack(r.match as unknown as MatchForPath, "/") +
              "&scroll=referee-rating&referee=" +
              encodeURIComponent(r.referee.slug),
            homeEmblemPath: r.match.homeTeam.emblemPath ?? null,
            awayEmblemPath: r.match.awayTeam.emblemPath ?? null,
          },
          feedback: r.comment
            ? {
                id: r.id,
                userName: r.user?.name || "Supporter",
                userHandle: r.user?.handle ?? null,
                userImage: r.user?.image ?? null,
                teamName: r.fanTeam?.name ?? null,
                teamSlug: r.fanTeam?.slug ?? null,
                teamEmblem: r.fanTeam?.emblemPath ?? null,
                likeCount: r.reactions.filter((rx) => rx.type === "LIKE").length,
                likedByMe:
                  currentUserId != null &&
                  r.reactions.some((rx) => rx.type === "LIKE" && rx.userId === currentUserId),
                replies: r.replies.map((reply) => ({
                  id: reply.id,
                  content: reply.content,
                  userName: reply.user.name || "Supporter",
                  userHandle: reply.user.handle,
                })),
                comment: r.comment,
                matchLabel: `${homeName} vs ${awayName}`,
                rating: r.rating,
              }
            : null,
        }
      })
    )

    const youtubeEmbedUrl = getYouTubeEmbedUrl((round as { youtubeUrl?: string | null }).youtubeUrl ?? null)
    const instagramEmbedUrl = getInstagramEmbedUrl(
      (round as { instagramUrl?: string | null }).instagramUrl ?? null
    )

    const hasRefereeData =
      Object.keys(bestByRole).length > 0 ||
      Object.keys(worstByRole).length > 0 ||
      allRoundReferees.length > 0
    if (!hasRefereeData && !youtubeEmbedUrl && !instagramEmbedUrl) {
      return null
    }

    return {
      leagueName: round.league.name,
      roundNumber: round.number,
      roundLabel: getRoundStageLabel(round.league.season.year, round.league.slug, round.number),
      bestByRole,
      worstByRole,
      allRoundReferees,
      youtubeEmbedUrl,
      instagramEmbedUrl,
    }
  }

  const [k1Highlight, k2Highlight] = await Promise.all([buildHighlight(k1Round1), buildHighlight(k2Round1)])

  // Hot moments: 포커스 라운드에 속한 경기의 모멘트만, seeVarCount 기준 상위
  let hotMoments: Array<{
    rank: number
    momentId: string
    matchId: string
    league: string
    homeName: string
    awayName: string
    homeEmblem: string
    awayEmblem: string
    time: string
    category: string | null
    varCount: number
    commentCount: number
    firstCommentPreview?: string
    matchDetailPath?: string
  }> = []
  if (focusMatchIds.length > 0) {
    try {
      // 포커스 라운드 경기별로 쟁점 순간이 있는 모든 경기가 메인에 나오도록 제한 없이 조회
      const rows = await prisma.moment.findMany({
        where: { matchId: { in: focusMatchIds } },
        orderBy: { seeVarCount: "desc" },
        include: {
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
      hotMoments = rows.map((mom, i) => {
        const firstContent = (mom as { comments?: { content: string }[] }).comments?.[0]?.content
        const firstCommentPreview = firstContent
          ? firstContent.replace(/\s+/g, " ").trim().slice(0, 40) + (firstContent.length > 40 ? "…" : "")
          : null
        const matchForPath = {
          roundOrder: mom.match.roundOrder,
          round: mom.match.round as { slug: string; league: { slug: string; season: { year: number } } },
        }
        return {
          rank: i + 1,
          momentId: mom.id,
          matchId: mom.matchId,
          league: mom.match.round.league.name.toUpperCase(),
          homeName: shortNameFromSlug(mom.match.homeTeam.slug),
          awayName: shortNameFromSlug(mom.match.awayTeam.slug),
          homeEmblem: mom.match.homeTeam.emblemPath ?? "",
          awayEmblem: mom.match.awayTeam.emblemPath ?? "",
          time: mom.startPeriod != null && mom.startMinuteInPeriod != null
            ? formatMomentTimeFromPeriod(mom.startPeriod, mom.startMinuteInPeriod)
            : mom.startMinute != null
              ? formatMatchMinuteForDisplay(mom.startMinute)
              : (mom.title ?? "—"),
          category: mom.category,
          varCount: mom.seeVarCount,
          commentCount: mom.commentCount,
          firstCommentPreview: firstCommentPreview ?? undefined,
          matchDetailPath: getMatchDetailPath(matchForPath),
        }
      })
    } catch (e: unknown) {
      const err = e as { code?: string }
      if (err?.code !== "P2021") throw e
    }
  }

  return (
    <>
      <KakaoAdFit />
      {hasFocusRound ? (
        <>
          {(k1Highlight || k2Highlight) && (
            <section className="mb-8 md:mb-12">
              <h2 className="text-xl md:text-2xl font-black italic tracking-tighter uppercase mb-6">
                라운드 베스트/워스트 심판
              </h2>
              <div className="space-y-8">
                {[k1Highlight, k2Highlight].map(
                  (h) =>
                    h && (
                      <div key={`${h.leagueName}-${h.roundNumber}`} className="space-y-2">
                        <p className="font-mono text-[10px] text-muted-foreground uppercase tracking-widest px-1">
                          {h.leagueName} · {h.roundLabel ?? `Round ${h.roundNumber}`}
                        </p>
                        <RoundRefereeBestWorstSection
                          bestByRole={h.bestByRole}
                          worstByRole={h.worstByRole}
                          allRoundReferees={h.allRoundReferees}
                          leagueName={h.leagueName}
                          roundNumber={h.roundNumber}
                          currentUserId={currentUserId}
                        />
                      </div>
                    )
                )}
              </div>
            </section>
          )}

          <HotMomentsSection hotMoments={hotMoments} />
          <LeagueMatchesSection
            k1Matches={k1Matches}
            k2Matches={k2Matches}
            k1RoundNumber={k1Round1?.number ?? 1}
            k1RoundLabel={k1Round1 ? getRoundStageLabel(k1Round1.league.season.year, k1Round1.league.slug, k1Round1.number) : null}
            k2RoundNumber={k2Round1?.number ?? 1}
            k2RoundLabel={k2Round1 ? getRoundStageLabel(k2Round1.league.season.year, k2Round1.league.slug, k2Round1.number) : null}
            hasK1Focus={k1Round1 !== null}
            hasK2Focus={k2Round1 !== null}
          />

          {/* 라운드 판정 리포트 - 메인 페이지 가장 하단 */}
          {(k1Highlight?.youtubeEmbedUrl ||
            k1Highlight?.instagramEmbedUrl ||
            k2Highlight?.youtubeEmbedUrl ||
            k2Highlight?.instagramEmbedUrl) && (
              <section className="mb-8 md:mb-12">
                <h2 className="text-xl md:text-2xl font-black italic tracking-tighter uppercase mb-6">
                  라운드 판정 리포트
                </h2>
                <div className="space-y-8">
                  {[k1Highlight, k2Highlight].map(
                    (h) =>
                      h &&
                      (h.youtubeEmbedUrl || h.instagramEmbedUrl) && (
                        <div key={`${h.leagueName}-${h.roundNumber}`} className="space-y-3 md:space-y-4">
                          <p className="font-mono text-[10px] text-muted-foreground uppercase tracking-widest">
                            {h.leagueName} · {h.roundLabel ?? `Round ${h.roundNumber}`}
                          </p>
                          <div className="flex flex-col gap-4 md:gap-6">
                            {h.youtubeEmbedUrl && (
                              <div className="border border-border bg-card/60 p-3 md:p-4">
                                <p className="font-mono text-[9px] md:text-[10px] text-muted-foreground uppercase tracking-widest mb-2">
                                  Round Review · YouTube
                                </p>
                                <div className="relative w-full pt-[56.25%] bg-black border border-border overflow-hidden">
                                  <iframe
                                    src={h.youtubeEmbedUrl}
                                    title="Round review video"
                                    className="absolute inset-0 w-full h-full"
                                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                                    allowFullScreen
                                    loading="lazy"
                                  />
                                </div>
                              </div>
                            )}
                            {h.instagramEmbedUrl && (
                              <div className="border border-border bg-card/60 p-3 md:p-4">
                                <p className="font-mono text-[9px] md:text-[10px] text-muted-foreground uppercase tracking-widest mb-2">
                                  Card News · Instagram
                                </p>
                                <div className="relative w-full pt-[125%] bg-black border border-border overflow-hidden">
                                  <iframe
                                    src={h.instagramEmbedUrl}
                                    title="Round card news"
                                    className="absolute inset-0 w-full h-full"
                                    allow="clipboard-write; encrypted-media; picture-in-picture; web-share"
                                    loading="lazy"
                                  />
                                </div>
                              </div>
                            )}
                          </div>
                        </div>
                      ),
                  )}
                </div>
              </section>
            )}
        </>
      ) : (
        <HomeEmptyState />
      )}
    </>
  )
}
