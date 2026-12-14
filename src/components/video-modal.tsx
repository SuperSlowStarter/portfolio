"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { PlayIcon } from "@/components/icons";

/** YouTube 일부공개 영상 임베드 주소. youtube-nocookie + referrer 정책(없으면 오류 153). enablejsapi는 시작 볼륨 지정용 */
export function ytSrc(id: string) {
  return `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0&playsinline=1&modestbranding=1&enablejsapi=1`;
}
export const YT_ALLOW = "autoplay; encrypted-media; picture-in-picture; fullscreen";

/** 재생이 시작될 때의 볼륨(0–100). 이후 조절은 플레이어에서 사용자가 한다 */
export const START_VOLUME = 30;
/**
 * 시작 화질 1080p: YouTube 임베드는 화질 지정 요청(vq, setPlaybackQuality)을 무시하고 플레이어 크기만 본다(실측).
 * 그래서 iframe을 1920×1080으로 그리고 화면 폭에 맞춰 축소한다. 조작 버튼도 같이 작아지므로
 * 틀 폭이 HD_MIN_WIDTH 이상일 때만 쓴다(모바일·좁은 창은 YouTube 자동 화질 그대로).
 */
const HD_W = 1920, HD_H = 1080, HD_MIN_WIDTH = 1100;

/** YouTube iframe. 플레이어가 준비되면 볼륨을 START_VOLUME으로 한 번 맞춘다 (iOS는 기기 볼륨만 따르므로 적용되지 않음) */
export function YtFrame({ id, title }: { id: string; title: string }) {
  const ref = useRef<HTMLIFrameElement>(null);
  useEffect(() => {
    const frame = ref.current;
    if (!frame) return;
    let done = false;
    const send = (msg: object) => frame.contentWindow?.postMessage(JSON.stringify(msg), "https://www.youtube-nocookie.com");
    // 플레이어가 응답할 때까지 "listening"을 보내 메시지 채널을 연다
    const knock = setInterval(() => send({ event: "listening", id: 1, channel: "widget" }), 250);
    const stop = setTimeout(() => clearInterval(knock), 15000);
    const onMsg = (e: MessageEvent) => {
      if (done || e.source !== frame.contentWindow || typeof e.data !== "string") return;
      let d: { event?: string } | null = null;
      try { d = JSON.parse(e.data); } catch { return; }
      if (d?.event === "onReady" || d?.event === "initialDelivery" || d?.event === "infoDelivery") {
        done = true;
        clearInterval(knock);
        send({ event: "command", func: "setVolume", args: [START_VOLUME] });
      }
    };
    window.addEventListener("message", onMsg);
    const box = frame.parentElement;
    const fit = () => {
      const w = box?.clientWidth ?? 0;
      const hd = w >= HD_MIN_WIDTH;
      frame.style.width = hd ? `${HD_W}px` : "";
      frame.style.height = hd ? `${HD_H}px` : "";
      frame.style.transformOrigin = hd ? "0 0" : "";
      frame.style.transform = hd ? `scale(${w / HD_W})` : "";
    };
    fit();
    const ro = box ? new ResizeObserver(fit) : null;
    if (box) ro?.observe(box);
    return () => {
      ro?.disconnect();
      window.removeEventListener("message", onMsg);
      clearInterval(knock);
      clearTimeout(stop);
    };
  }, [id]);
  return <iframe ref={ref} src={ytSrc(id)} title={title} allow={YT_ALLOW} referrerPolicy="strict-origin-when-cross-origin" />;
}

/**
 * 사이트에 직접 올린 영상 파일(public/video/*) 재생. YouTube 임베드는 화질을 플레이어 크기·회선에 따라 제멋대로 고르므로
 * 쇼릴만 파일로 틀어 1080p를 고정한다. 조작은 브라우저 기본 플레이어, 시작 볼륨은 START_VOLUME
 */
export function FileFrame({ src, title }: { src: string; title: string }) {
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const v = ref.current;
    if (!v) return;
    v.volume = START_VOLUME / 100;
    v.play().catch(() => {});
  }, [src]);
  return <video ref={ref} className="vfile" src={src} controls autoPlay playsInline preload="auto" aria-label={title} />;
}

/** id가 "/"로 시작하면 사이트에 올린 파일, 아니면 YouTube 영상 id */
export function Player({ id, title }: { id: string; title: string }) {
  return id.startsWith("/") ? <FileFrame src={id} title={title} /> : <YtFrame id={id} title={title} />;
}

type Ctx = { open: (id: string, title: string) => void };
const VideoCtx = createContext<Ctx>({ open: () => {} });
export const useVideo = () => useContext(VideoCtx);

export function VideoModalProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<{ id: string; title: string } | null>(null);
  const [on, setOn] = useState(false);
  const last = useRef<HTMLElement | null>(null);
  const closeRef = useRef<HTMLButtonElement>(null);

  const open = useCallback((id: string, title: string) => {
    last.current = document.activeElement as HTMLElement;
    setState({ id, title });
    requestAnimationFrame(() => requestAnimationFrame(() => setOn(true)));
  }, []);
  const close = useCallback(() => {
    setOn(false);
    setTimeout(() => setState(null), 500);
    last.current?.focus();
  }, []);

  useEffect(() => {
    if (!state) return;
    closeRef.current?.focus();
    const key = (e: KeyboardEvent) => e.key === "Escape" && close();
    document.addEventListener("keydown", key);
    document.documentElement.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", key);
      document.documentElement.style.overflow = "";
    };
  }, [state, close]);

  return (
    <VideoCtx.Provider value={{ open }}>
      {children}
      {state && (
        <div
          className={`vmodal ${on ? "is-on" : ""}`}
          role="dialog"
          aria-modal="true"
          aria-label={`${state.title} 영상`}
          onClick={(e) => e.target === e.currentTarget && close()}
        >
          <div className="vmodal-in">
            <div className="vmodal-bar">
              <span className="mono">{state.title}</span>
              <button ref={closeRef} type="button" className="vmodal-x" onClick={close}>
                닫기 <span aria-hidden>✕</span>
              </button>
            </div>
            <div className="vmodal-frame">
              <Player id={state.id} title={state.title} />
            </div>
          </div>
        </div>
      )}
    </VideoCtx.Provider>
  );
}

export function PlayButton({ id, title, label = "영상 보기", className = "" }: { id: string; title: string; label?: string; className?: string }) {
  const { open } = useVideo();
  if (!id) return null;
  return (
    <button type="button" className={`btn ${className}`} onClick={() => open(id, title)}>
      <PlayIcon />
      {label}
    </button>
  );
}
