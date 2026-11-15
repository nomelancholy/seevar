"use client"

import { useRef, useState } from "react"
import { Clapperboard, Loader2, MessageCircle } from "lucide-react"
import { EmblemImage } from "@/components/ui/EmblemImage"
import { MomentCommentModal } from "@/components/home/MomentCommentModal"
import type { HotMomentItem } from "@/components/home/HotMomentsSection"
import { MomentVideo } from "@/components/moments/MomentVideo"
import { getDecisionCategory } from "@/lib/decision-categories"
import { setMomentVideo } from "@/lib/actions/moments"
import { uploadMomentMedia } from "@/lib/actions/upload-moment-media"

export type MomentBoardItem = HotMomentItem & {
  momentId: string
  videoUrl: string | null
  authorName: string | null
  createdAt: string
}

type Props = {
  moments: MomentBoardItem[]
  isAdmin: boolean
}

function AdminVideoEditor({
  momentId,
  videoUrl,
  onSaved,
}: {
  momentId: string
  videoUrl: string | null
  onSaved: (videoUrl: string | null) => void
}) {
  const [open, setOpen] = useState(false)
  const [value, setValue] = useState(videoUrl ?? "")
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  async function save(next: string | null) {
    setPending(true)
    setError(null)
    const result = await setMomentVideo(momentId, next)
    setPending(false)
    if (!result.ok) {
      setError(result.error)
      return
    }
    setValue(result.videoUrl ?? "")
    onSaved(result.videoUrl)
    setOpen(false)
  }

  async function handleUpload(file: File) {
    setPending(true)
    setError(null)
    const formData = new FormData()
    formData.append("file", file)
    const result = await uploadMomentMedia(formData)
    setPending(false)
    if (!result.ok) {
      setError(result.error)
      return
    }
    setValue(result.url)
  }

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="w-full border border-dashed border-border px-3 py-2 font-mono text-[10px] md:text-xs text-muted-foreground hover:border-primary hover:text-foreground transition-colors"
      >
        [관리자] {videoUrl ? "영상 수정" : "영상 붙이기"}
      </button>
    )
  }

  return (
    <div className="border border-border bg-muted/10 p-3 space-y-2 font-mono text-[10px] md:text-xs">
      <input
        type="url"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        placeholder="YouTube·Instagram 링크 또는 영상 URL"
        className="w-full bg-background border border-border px-2 py-1.5 focus:border-primary outline-none"
      />
      <input
        ref={fileRef}
        type="file"
        accept="video/mp4,video/webm,video/quicktime"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0]
          if (file) void handleUpload(file)
          e.target.value = ""
        }}
      />
      {error && <p className="text-destructive">{error}</p>}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          disabled={pending}
          onClick={() => save(value)}
          className="border border-primary bg-primary text-primary-foreground px-3 py-1.5 disabled:opacity-50 inline-flex items-center gap-1"
        >
          {pending && <Loader2 className="size-3 animate-spin" />}
          저장
        </button>
        <button
          type="button"
          disabled={pending}
          onClick={() => fileRef.current?.click()}
          className="border border-border px-3 py-1.5 hover:bg-muted/50 disabled:opacity-50"
        >
          파일 업로드
        </button>
        {videoUrl && (
          <button
            type="button"
            disabled={pending}
            onClick={() => save(null)}
            className="border border-border px-3 py-1.5 text-destructive hover:bg-muted/50 disabled:opacity-50"
          >
            영상 제거
          </button>
        )}
        <button
          type="button"
          disabled={pending}
          onClick={() => {
            setValue(videoUrl ?? "")
            setError(null)
            setOpen(false)
          }}
          className="border border-border px-3 py-1.5 hover:bg-muted/50 disabled:opacity-50"
        >
          취소
        </button>
      </div>
    </div>
  )
}

export function MomentsBoard({ moments, isAdmin }: Props) {
  const [items, setItems] = useState(moments)
  const [selected, setSelected] = useState<MomentBoardItem | null>(null)
  const [modalOpen, setModalOpen] = useState(false)

  // 필터·페이지가 바뀌어 서버에서 새 목록이 오면 교체
  const [prevMoments, setPrevMoments] = useState(moments)
  if (prevMoments !== moments) {
    setPrevMoments(moments)
    setItems(moments)
  }

  const updateVideo = (momentId: string, videoUrl: string | null) => {
    setItems((prev) => prev.map((item) => (item.momentId === momentId ? { ...item, videoUrl } : item)))
  }

  return (
    <>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 md:gap-6">
        {items.map((m) => {
          const category = getDecisionCategory(m.category)
          return (
            <article key={m.momentId} className="ledger-surface p-4 flex flex-col gap-3 min-w-0">
              <button
                type="button"
                onClick={() => {
                  setSelected(m)
                  setModalOpen(true)
                }}
                className="block w-full min-w-0 text-left hover:opacity-90 transition-opacity"
              >
                <div className="flex items-center justify-between gap-2 text-[10px] md:text-xs text-muted-foreground font-mono mb-1.5">
                  <span>{m.league}</span>
                  {m.videoUrl && (
                    <span className="inline-flex items-center gap-1 text-primary font-bold">
                      <Clapperboard className="size-3" />
                      영상
                    </span>
                  )}
                </div>
                <div className="font-black text-sm md:text-base mb-1.5 flex items-center gap-1.5 min-w-0">
                  <EmblemImage src={m.homeEmblem} width={18} height={18} className="w-4 h-4 shrink-0" />
                  <span className="truncate">{m.homeName}</span>
                  <span className="shrink-0 text-muted-foreground">vs</span>
                  <EmblemImage src={m.awayEmblem} width={18} height={18} className="w-4 h-4 shrink-0" />
                  <span className="truncate">{m.awayName}</span>
                </div>
                <div className="flex flex-wrap items-center gap-2 font-mono text-[10px] md:text-xs mb-2">
                  <span className="text-primary font-bold">{m.time}</span>
                  {category && (
                    <span className="border border-border px-1.5 py-0.5 text-muted-foreground">
                      {category.label}
                    </span>
                  )}
                </div>
                {m.firstCommentPreview && (
                  <p className="text-xs md:text-sm text-foreground line-clamp-2">{m.firstCommentPreview}</p>
                )}
              </button>

              {m.videoUrl && <MomentVideo url={m.videoUrl} />}

              <div className="mt-auto flex items-center justify-between gap-2 border-t border-border pt-2 font-mono text-[10px] md:text-xs text-muted-foreground">
                <span className="truncate">
                  {m.authorName ?? "탈퇴한 사용자"} · {new Date(m.createdAt).toLocaleDateString("ko-KR")}
                </span>
                <span className="flex shrink-0 items-center gap-3">
                  <span>이의 제기 {m.varCount.toLocaleString()}</span>
                  <span className="flex items-center gap-1">
                    <MessageCircle className="size-3" />
                    {m.commentCount}
                  </span>
                </span>
              </div>

              {isAdmin && (
                <AdminVideoEditor
                  momentId={m.momentId}
                  videoUrl={m.videoUrl}
                  onSaved={(videoUrl) => updateVideo(m.momentId, videoUrl)}
                />
              )}
            </article>
          )
        })}
      </div>

      <MomentCommentModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        moment={selected}
        matchDetailPath={selected?.matchDetailPath}
      />
    </>
  )
}
