"use client";

import Link from "next/link";
import Image from "next/image";
import { User, Menu, Youtube, Instagram, BookOpen } from "lucide-react";
import { getLevelFromXp, getXpProgressPercent } from "@/lib/utils/xp";
import {
  Sheet,
  SheetContent,
  SheetTitle,
  SheetTrigger,
  SheetClose,
} from "@/components/ui/sheet";
import { UserDrawerContent } from "./UserDrawerContent";
import { NotificationModal } from "./NotificationModal";

export type NavUser = {
  id: string;
  name: string | null;
  email: string | null;
  image: string | null;
  xp: number;
  supportingTeam: {
    id: string;
    name: string;
    emblemPath: string | null;
  } | null;
};

const SEEVAR_YOUTUBE_URL = "https://www.youtube.com/@seevar.online"
const SEEVAR_INSTAGRAM_URL = "https://www.instagram.com/seevar.online"
const IFAB_LAWS_URL = "https://www.theifab.com/"

type SiteNavProps = { user: NavUser | null; unreadNotificationCount?: number };

// 1024~1279px에서는 메뉴 자리가 모자라 소셜 아이콘은 넓은 화면에서만 (모바일 시트에는 항상 있음)
const socialIconClass =
  "hidden xl:inline-flex p-2 rounded-full text-muted-foreground hover:text-foreground transition-colors shrink-0"

export function SiteNav({ user, unreadNotificationCount = 0 }: SiteNavProps) {
  const navLinks = [
    { href: "/about", label: "서비스 소개" },
    { href: "/notice", label: "공지사항" },
    { href: "/matches", label: "경기 기록" },
    { href: "/moments", label: "쟁점 순간" },
    { href: "/referees", label: "심판 정보" },
    { href: "/teams", label: "팀 정보" },
  ];

  return (
    <nav className="max-w-7xl mx-auto flex flex-col lg:flex-row items-center justify-between gap-4 lg:gap-6 mb-8 lg:mb-12 border-b border-border pb-6 w-full">
      <div className="flex items-center justify-between w-full lg:w-auto gap-4 shrink-0 lg:min-w-0">
        {/* 모바일: 햄버거 → 왼쪽 메뉴 시트 */}
        <Sheet>
          <SheetTrigger asChild>
            <button
              type="button"
              className="lg:hidden p-2 -ml-2 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted/50 transition-colors"
              aria-label="메뉴 열기"
            >
              <Menu className="size-6" />
            </button>
          </SheetTrigger>
          <SheetContent side="left" className="w-[280px] sm:max-w-[85vw] p-0 flex flex-col">
            <SheetTitle className="sr-only">메뉴</SheetTitle>
            <div className="p-4 border-b border-border">
              <Link href="/" className="text-xl font-black tracking-tighter italic">
                SEE <span className="text-primary">VAR</span>
              </Link>
            </div>
            <nav className="flex flex-col p-4 gap-1 font-mono text-base font-bold tracking-widest flex-1">
              {navLinks.map(({ href, label }) => (
                <SheetClose asChild key={href}>
                  <Link
                    href={href}
                    className="py-3 px-3 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted/50 transition-colors"
                  >
                    {label}
                  </Link>
                </SheetClose>
              ))}
            </nav>
            <div className="p-4 border-t border-border flex items-center gap-2 shrink-0">
              <a
                href={SEEVAR_YOUTUBE_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="p-2 rounded-full text-muted-foreground hover:text-[#FF0000] hover:bg-muted/50 transition-colors"
                aria-label="SEE VAR YouTube"
              >
                <Youtube className="size-5" />
              </a>
              <a
                href={SEEVAR_INSTAGRAM_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="p-2 rounded-full text-muted-foreground hover:text-[#E4405F] hover:bg-muted/50 transition-colors"
                aria-label="SEE VAR Instagram"
              >
                <Instagram className="size-5" />
              </a>
              <a
                href={IFAB_LAWS_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="p-2 rounded-full text-muted-foreground hover:text-primary hover:bg-muted/50 transition-colors"
                aria-label="IFAB Laws of the Game"
              >
                <BookOpen className="size-5" />
              </a>
            </div>
          </SheetContent>
        </Sheet>
        <Link
          href="/"
          className="text-2xl lg:text-3xl font-black tracking-tighter leading-none italic hover:opacity-80 transition-opacity"
        >
          SEE <span className="text-primary">VAR</span>
        </Link>
        <div
          className="h-8 w-px bg-border hidden lg:block shrink-0 lg:ml-8"
          aria-hidden
        />
        {user ? (
          <NotificationModal
            unreadCount={unreadNotificationCount}
            compact
            className="lg:hidden relative p-2 rounded-full text-muted-foreground hover:text-foreground transition-colors shrink-0"
            ariaLabel={
              unreadNotificationCount > 0
                ? `알림 ${unreadNotificationCount}건`
                : "알림"
            }
          />
        ) : null}
        {/* 모바일: 레벨/경험치 + 프로필(이미지) + 우하단 엠블럼 → 드로어 */}
        {user ? (
          <div className="lg:hidden text-[9px] text-muted-foreground mr-1 whitespace-nowrap" aria-label={`레벨 ${getLevelFromXp(user.xp ?? 0)}, 진행률 ${getXpProgressPercent(user.xp ?? 0)}%`}>
            Lv.{getLevelFromXp(user.xp ?? 0)} · {getXpProgressPercent(user.xp ?? 0)}%
          </div>
        ) : null}
        <Sheet>
          <SheetTrigger asChild>
            <button
              type="button"
              className="lg:hidden relative shrink-0 rounded-full border border-border bg-card overflow-visible p-0 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
              aria-label={
                user ? "마이페이지 열기" : "네이버 로그인 또는 회원가입"
              }
            >
              <div className="w-9 h-9 rounded-full overflow-hidden bg-card flex items-center justify-center">
                {user?.image ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={user.image}
                    alt=""
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <User className="size-[18px] text-muted-foreground" />
                )}
              </div>
              {user?.supportingTeam?.emblemPath && (
                <div className="absolute -bottom-1 -right-2 w-5 h-5 bg-white rounded-full border border-zinc-200 flex items-center justify-center p-0.5 shadow-lg z-10 overflow-hidden">
                  <Image
                    src={user.supportingTeam.emblemPath}
                    alt=""
                    width={20}
                    height={20}
                    className="w-full h-full object-contain"
                  />
                </div>
              )}
            </button>
          </SheetTrigger>
          <SheetContent side="right" className="w-[320px] sm:max-w-[320px] p-0">
            <SheetTitle className="sr-only">마이페이지</SheetTitle>
            <UserDrawerContent user={user} onClose={() => {}} />
          </SheetContent>
        </Sheet>
      </div>

      {/* 데스크톱: 메뉴 링크 — 중앙 균형 배치 / 모바일: 햄버거 메뉴로 대체 */}
      <div className="hidden lg:flex flex-1 items-center justify-center gap-4 2xl:gap-10 text-sm xl:text-base font-bold tracking-normal xl:tracking-widest font-mono min-w-0">
        {navLinks.map(({ href, label }) => (
          <Link
            key={href}
            href={href}
            className="menu-link text-muted-foreground hover:text-foreground whitespace-nowrap"
          >
            {label}
          </Link>
        ))}
      </div>

      {/* 데스크톱: 유튜브·인스타·IFAB 아이콘 + 알림 + 로그인 시 Supporting / 비로그인 시 LOG IN */}
      <div className="hidden lg:flex items-center shrink-0 lg:ml-6 xl:ml-8 gap-1">
        <a
          href={SEEVAR_YOUTUBE_URL}
          target="_blank"
          rel="noopener noreferrer"
          className={socialIconClass}
          aria-label="SEE VAR YouTube"
        >
          <Youtube className="size-5" />
        </a>
        <a
          href={SEEVAR_INSTAGRAM_URL}
          target="_blank"
          rel="noopener noreferrer"
          className={socialIconClass}
          aria-label="SEE VAR Instagram"
        >
          <Instagram className="size-5" />
        </a>
        <a
          href={IFAB_LAWS_URL}
          target="_blank"
          rel="noopener noreferrer"
          className={socialIconClass}
          aria-label="IFAB Laws of the Game"
        >
          <BookOpen className="size-5" />
        </a>
        {user ? (
          <>
            <NotificationModal
              unreadCount={unreadNotificationCount}
              className="relative p-2 rounded-full text-muted-foreground hover:text-foreground transition-colors"
              ariaLabel={
                unreadNotificationCount > 0
                  ? `알림 ${unreadNotificationCount}건`
                  : "알림"
              }
            />
            <Sheet>
              <SheetTrigger asChild>
                <button
                  type="button"
                  className="hidden lg:flex items-center gap-3 pl-4 xl:pl-8 border-l border-border cursor-pointer group"
                  aria-label="마이페이지 열기"
                >
                  <div className="flex flex-col items-end">
                    <span className="text-[9px] text-muted-foreground leading-none mb-1 uppercase">
                      Supporting
                    </span>
                    <span className="text-[10px] text-foreground leading-none font-black italic">
                      {user.supportingTeam?.name ?? "미설정"}
                    </span>
                  </div>
                  <div className="text-[10px] text-muted-foreground whitespace-nowrap text-right" aria-label={`레벨 ${getLevelFromXp(user.xp ?? 0)}, 진행률 ${getXpProgressPercent(user.xp ?? 0)}%`}>
                    Lv.{getLevelFromXp(user.xp ?? 0)} · {getXpProgressPercent(user.xp ?? 0)}%
                  </div>
                  <div className="relative shrink-0">
                    <div className="w-11 h-11 rounded-full border border-border overflow-hidden bg-card flex items-center justify-center group-hover:border-foreground transition-colors relative">
                      {user.image ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={user.image}
                          alt=""
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <User className="size-5 text-muted-foreground" />
                      )}
                    </div>
                    {user.supportingTeam?.emblemPath && (
                      <div className="absolute -bottom-1 -right-1 w-5 h-5 bg-white rounded-full border border-zinc-200 flex items-center justify-center p-0.5 shadow-lg z-10 overflow-hidden">
                        <Image
                          src={user.supportingTeam.emblemPath}
                          alt=""
                          width={20}
                          height={20}
                          className="w-full h-full object-contain"
                        />
                      </div>
                    )}
                  </div>
                </button>
              </SheetTrigger>
              <SheetContent
                side="right"
                className="w-[320px] sm:max-w-[320px] p-0"
              >
                <SheetTitle className="sr-only">마이페이지</SheetTitle>
                <UserDrawerContent user={user} onClose={() => {}} />
              </SheetContent>
            </Sheet>
          </>
        ) : (
          <>
            <Link
              href="/login"
              className="hidden lg:flex items-center gap-3 pl-4 xl:pl-8 border-l border-border group text-muted-foreground hover:text-foreground transition-colors"
              aria-label="로그인 또는 회원가입"
            >
              <div className="flex flex-col items-end">
                <span className="text-[9px] leading-none mb-0.5 uppercase text-muted-foreground">
                  LOG IN ·
                </span>
                <span className="text-[9px] leading-none uppercase text-muted-foreground">
                  SIGN UP
                </span>
              </div>
              <div className="w-11 h-11 rounded-full border border-border overflow-hidden bg-card flex items-center justify-center group-hover:border-foreground transition-colors shrink-0">
                <User className="size-5 text-muted-foreground" />
              </div>
            </Link>
          </>
        )}
      </div>
    </nav>
  );
}
