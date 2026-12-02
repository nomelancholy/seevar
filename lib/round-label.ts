/** Official schedule stage names. Keep numeric match-center identifiers stable for sync and URLs. */
export function getRoundStageLabel(year: number, leagueSlug: string, roundNumber: number): string | null {
  // 2026 K League 2: the schedule calls these 준PO; the match center uses roundId 35.
  if (year === 2026 && leagueSlug.toLowerCase() === "k-league-2" && roundNumber === 35) {
    return "승격 준PO"
  }
  return null
}
