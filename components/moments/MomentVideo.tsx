"use client"

import { TextWithEmbedPreview } from "@/components/embed/TextWithEmbedPreview"
import { AdaptiveVideo } from "@/components/media/AdaptiveVideo"
import { parseEmbedSegments } from "@/lib/embed-urls"

/** 운영자가 붙인 쟁점 순간 영상. YouTube/Instagram 링크는 임베드, 그 외(업로드 영상)는 플레이어로 재생 */
export function MomentVideo({ url }: { url: string }) {
  const isEmbed = parseEmbedSegments(url).some((segment) => segment.type !== "text")
  if (isEmbed) return <TextWithEmbedPreview text={url} className="block [&>span]:max-w-full" />
  return (
    <AdaptiveVideo
      src={url}
      preload="metadata"
      className="aspect-video w-full rounded border border-border bg-black"
    />
  )
}
