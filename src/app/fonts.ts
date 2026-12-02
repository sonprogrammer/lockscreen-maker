import { Black_Han_Sans, Gowun_Dodum, Nanum_Myeongjo, Nanum_Pen_Script } from "next/font/google";
import localFont from "next/font/local";
import type { FontId } from "@/types/editor";

// 한글 subset은 next/font가 지원하지 않아 전체 글리프가 로드된다. 선택된 글꼴만 쓰이도록 preload는 끈다.
const pretendard = localFont({
  src: "./fonts/PretendardVariable.woff2",
  weight: "45 920",
  display: "swap",
  preload: false,
  variable: "--font-pretendard",
});
const nanumMyeongjo = Nanum_Myeongjo({
  weight: "400",
  subsets: ["latin"],
  display: "swap",
  preload: false,
  variable: "--font-nanum-myeongjo",
});
const nanumPen = Nanum_Pen_Script({
  weight: "400",
  subsets: ["latin"],
  display: "swap",
  preload: false,
  variable: "--font-nanum-pen",
});
const gowunDodum = Gowun_Dodum({
  weight: "400",
  subsets: ["latin"],
  display: "swap",
  preload: false,
  variable: "--font-gowun-dodum",
});
const blackHanSans = Black_Han_Sans({
  weight: "400",
  subsets: ["latin"],
  display: "swap",
  preload: false,
  variable: "--font-black-han-sans",
});

export const FONT_FAMILIES: Record<FontId, string> = {
  pretendard: pretendard.style.fontFamily,
  "nanum-myeongjo": nanumMyeongjo.style.fontFamily,
  "nanum-pen": nanumPen.style.fontFamily,
  "gowun-dodum": gowunDodum.style.fontFamily,
  "black-han-sans": blackHanSans.style.fontFamily,
};

export const fontVariableClassNames = [pretendard, nanumMyeongjo, nanumPen, gowunDodum, blackHanSans]
  .map((f) => f.variable)
  .join(" ");
