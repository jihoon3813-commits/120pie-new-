"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useQuery } from "convex/react";
import { Check, ChevronLeft, ChevronRight } from "lucide-react";
import { api } from "@/convex/_generated/api";
import { optimizeCloudinaryUrl } from "@/app/utils/cloudinary";
import { isPopupCurrentlyActive } from "@/app/utils/popup";

interface SitePopupModalProps {
  targetPage: "brand" | "franchise";
  onInquiryClick?: () => void;
}

const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;
const PORTAL_MENU_KEYS = new Set([
  "order",
  "orders",
  "material",
  "materials",
  "training",
  "inquiry",
  "notice",
  "dashboard",
  "history",
  "pr",
  "profile",
]);

function readClosedMap(storageKey: string): Record<string, number> {
  try {
    const raw = localStorage.getItem(storageKey);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return {};
    const now = Date.now();
    const cleaned: Record<string, number> = {};
    for (const [id, until] of Object.entries(parsed)) {
      if (typeof until === "number" && until > now) {
        cleaned[id] = until;
      }
    }
    return cleaned;
  } catch {
    return {};
  }
}

export default function SitePopupModal({
  targetPage,
  onInquiryClick,
}: SitePopupModalProps) {
  const [showPopup, setShowPopup] = useState(false);
  const [currentPopupIdx, setCurrentPopupIdx] = useState(0);

  const closedMapKey = `120_popup_closed_map_${targetPage}`;
  const sessionKey = `120_popup_closed_session_${targetPage}`;

  const convexPopupsList = useQuery(api.popups.list);
  const activePopups = useMemo(() => {
    if (!convexPopupsList) return undefined;
    return convexPopupsList.filter((p: any) => isPopupCurrentlyActive(p, targetPage));
  }, [convexPopupsList, targetPage]);

  useEffect(() => {
    try {
      const urlParams = new URLSearchParams(window.location.search);
      if (urlParams.get("reset_popup") === "true") {
        localStorage.removeItem(closedMapKey);
        sessionStorage.removeItem(sessionKey);
      }
    } catch {
      // ignore storage access errors
    }
  }, [closedMapKey, sessionKey]);

  useEffect(() => {
    if (activePopups === undefined) return;
    if (activePopups.length === 0) {
      setShowPopup(false);
      return;
    }

    activePopups.forEach((p: any) => {
      if (p.image) {
        const img = new Image();
        img.src = optimizeCloudinaryUrl(p.image);
      }
    });

    try {
      const urlParams = new URLSearchParams(window.location.search);
      if (urlParams.get("test_popup") === "true") {
        setShowPopup(true);
        return;
      }

      if (sessionStorage.getItem(sessionKey) === "true") {
        setShowPopup(false);
        return;
      }

      const closedMap = readClosedMap(closedMapKey);
      const hasUnseenPopup = activePopups.some((p: any) => !closedMap[String(p._id)]);
      setShowPopup(hasUnseenPopup);
    } catch {
      setShowPopup(true);
    }
  }, [activePopups, closedMapKey, sessionKey]);

  const activeList = activePopups || [];
  const safePopupIdx = Math.min(currentPopupIdx, Math.max(0, activeList.length - 1));
  const currentActivePopup = activeList[safePopupIdx];

  const closeForSession = () => {
    try {
      sessionStorage.setItem(sessionKey, "true");
    } catch {
      // ignore
    }
    setShowPopup(false);
  };

  const closeForSevenDays = () => {
    try {
      const closedMap = readClosedMap(closedMapKey);
      const until = Date.now() + SEVEN_DAYS_MS;
      activeList.forEach((p: any) => {
        closedMap[String(p._id)] = until;
      });
      localStorage.setItem(closedMapKey, JSON.stringify(closedMap));
      sessionStorage.setItem(sessionKey, "true");
    } catch {
      // ignore
    }
    setShowPopup(false);
  };

  useEffect(() => {
    if (!showPopup) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        closeForSession();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  });

  if (!showPopup || !currentActivePopup) return null;

  const handlePopupClick = () => {
    const rawLink = (currentActivePopup.link || "").trim();
    if (!rawLink) return;

    if (rawLink.startsWith("http://") || rawLink.startsWith("https://")) {
      window.open(rawLink, "_blank", "noopener,noreferrer");
      return;
    }

    if (
      rawLink === "inquiry" ||
      rawLink === "consult" ||
      rawLink.includes("consultation")
    ) {
      closeForSession();
      if (onInquiryClick) {
        onInquiryClick();
      } else {
        window.location.href = "/franchise";
      }
      return;
    }

    const cleanLink = rawLink.startsWith("/") ? rawLink.slice(1) : rawLink;
    if (PORTAL_MENU_KEYS.has(cleanLink)) {
      closeForSession();
      window.location.href = `/portal?menu=${encodeURIComponent(cleanLink)}`;
      return;
    }

    closeForSession();
    window.location.href = rawLink.startsWith("/") ? rawLink : `/${rawLink}`;
  };

  return (
    <div
      className="fixed inset-0 z-[120] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 animate-fadeIn text-[#2d2026]"
      onClick={closeForSession}
      role="dialog"
      aria-modal="true"
      aria-label={currentActivePopup.title || "공지 팝업"}
    >
      <div
        className="w-full max-w-[360px] sm:max-w-[380px] bg-white rounded-2xl overflow-hidden shadow-2xl flex flex-col relative animate-scaleUp select-none text-left"
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className={`w-full aspect-[3/4] bg-slate-900 relative overflow-hidden flex items-center justify-center ${
            currentActivePopup.link ? "cursor-pointer group" : ""
          }`}
          onClick={handlePopupClick}
        >
          {currentActivePopup.image ? (
            <img
              src={optimizeCloudinaryUrl(currentActivePopup.image)}
              alt={currentActivePopup.title}
              loading="eager"
              decoding="sync"
              className="w-full h-full object-cover group-hover:scale-[1.01] transition-transform duration-300"
            />
          ) : (
            <div className="p-6 text-center text-white space-y-2">
              <h4 className="font-bold text-lg">{currentActivePopup.title}</h4>
            </div>
          )}

          {activeList.length > 1 && (
            <>
              <div className="absolute top-3.5 right-3.5 bg-black/65 backdrop-blur-sm text-white text-xs font-black px-2.5 py-1 rounded-full shadow-md z-20 pointer-events-none">
                {safePopupIdx + 1} / {activeList.length}
              </div>

              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setCurrentPopupIdx((prev) =>
                    prev > 0 ? prev - 1 : activeList.length - 1
                  );
                }}
                className="absolute left-2.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-black/50 hover:bg-black/80 text-white flex items-center justify-center backdrop-blur-xs transition-all cursor-pointer z-20 shadow-md border-0"
                title="이전 팝업"
                aria-label="이전 팝업"
              >
                <ChevronLeft size={20} />
              </button>

              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setCurrentPopupIdx((prev) =>
                    prev < activeList.length - 1 ? prev + 1 : 0
                  );
                }}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-black/50 hover:bg-black/80 text-white flex items-center justify-center backdrop-blur-xs transition-all cursor-pointer z-20 shadow-md border-0"
                title="다음 팝업"
                aria-label="다음 팝업"
              >
                <ChevronRight size={20} />
              </button>

              <div className="absolute bottom-3 inset-x-0 flex justify-center items-center gap-1.5 z-20 pointer-events-none">
                {activeList.map((_: any, i: number) => (
                  <span
                    key={i}
                    className={`h-1.5 rounded-full transition-all duration-300 ${
                      i === safePopupIdx ? "w-5 bg-white shadow-xs" : "w-1.5 bg-white/50"
                    }`}
                  />
                ))}
              </div>
            </>
          )}
        </div>

        <div className="bg-[#F8FAFC] border-t border-slate-100 py-3 px-5 flex justify-between items-center text-xs font-bold text-slate-600 select-none">
          <button
            type="button"
            onClick={closeForSevenDays}
            className="hover:text-slate-900 transition-colors flex items-center gap-1.5 cursor-pointer border-0 bg-transparent font-bold text-slate-600"
          >
            <Check size={14} className="text-[#F5AC00]" /> 7일 동안 보지 않기
          </button>
          <button
            type="button"
            onClick={closeForSession}
            className="hover:text-rose-600 font-black transition-colors cursor-pointer border-0 bg-transparent text-slate-700"
          >
            닫기
          </button>
        </div>
      </div>
    </div>
  );
}
