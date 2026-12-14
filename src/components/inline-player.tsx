"use client";

import { useState } from "react";
import { LoopVideo } from "@/components/loop-video";
import { PlayIcon } from "@/components/icons";
import { Player } from "@/components/video-modal";

/** 반복 영상 위 재생 버튼 → 누르면 그 자리에서 재생 (쇼릴은 사이트에 올린 파일, 작품 상세 상단은 YouTube). youtube에 "/"로 시작하는 경로를 주면 파일 재생 */
export function InlinePlayer({
  youtube,
  loop,
  poster,
  title,
  caption,
  eager,
}: {
  youtube: string;
  loop: string;
  poster: string;
  title: string;
  caption?: React.ReactNode;
  eager?: boolean;
}) {
  const [playing, setPlaying] = useState(false);
  return (
    <div className={`iplayer ${playing ? "is-playing" : ""}`}>
      {playing ? (
        <Player id={youtube} title={title} />
      ) : (
        <>
          <LoopVideo src={loop} poster={poster} className="iplayer-loop" label={`${title} 미리보기`} eager={eager} />
          <div className="iplayer-shade" aria-hidden />
          {caption && <div className="iplayer-cap">{caption}</div>}
          <button type="button" className="iplayer-btn" onClick={() => setPlaying(true)} aria-label={`${title} 전체 영상 재생`}>
            <span className="iplayer-disc"><PlayIcon /></span>
            <span className="iplayer-lbl">전체 영상 재생</span>
          </button>
        </>
      )}
    </div>
  );
}
