"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";

const ADS_CORE_SCRIPT_ID = "AdsCoreLoader108998";
const ADS_CORE_SCRIPT_SRC =
  "https://sads.adsboosters.xyz/f1f110f8c26ef054980368da6c19652e.js";
const ADS_OPTIMIZER_STYLE_ID = "fwsf-ad-top-optimizer";
const SCROLL_HIDE_Y = 10;
const SCROLL_SHOW_Y = 2;

const AD_NODE_SELECTOR = [
  'div[id^="AdsCore"]',
  'div[id$="-top-scroll"]',
  'div[id$="-topscroll"]',
  ".ads-core-ads",
  'iframe[title="Ads-iframe"]',
  'iframe[src*="adsboosters"]',
  'a[href*="adsboosters"]',
].join(", ");

function isAdFreePath(pathname: string): boolean {
  return (
    pathname.includes("admin") ||
    pathname.includes("shobhit") ||
    pathname === "/support" ||
    pathname.startsWith("/support/") ||
    pathname === "/donate" ||
    pathname.startsWith("/donate/") ||
    pathname === "/benefits" ||
    pathname.startsWith("/benefits/")
  );
}

function setAdPushPx(px: number) {
  const value = `${Math.max(0, Math.round(px))}px`;
  if (document.documentElement.style.getPropertyValue("--fwsf-ad-push") !== value) {
    document.documentElement.style.setProperty("--fwsf-ad-push", value);
  }
}

function tagAndPositionAdNodes(resizeObserver?: ResizeObserver): void {
  const matches = document.querySelectorAll(AD_NODE_SELECTOR);
  if (matches.length === 0) {
    setAdPushPx(0);
    return;
  }

  let activeBannerHeight = 0;

  matches.forEach((node) => {
    if (node instanceof HTMLElement) {
      const nodeStyle = window.getComputedStyle(node);
      const nodeRect = node.getBoundingClientRect();
      if (
        nodeStyle.display === "none" ||
        nodeStyle.visibility === "hidden" ||
        (nodeRect.width > 0 && nodeRect.width < 10 && nodeRect.height < 10)
      ) {
        return;
      }
    }

    let cur: HTMLElement | null = node instanceof HTMLElement ? node : node.parentElement;
    let topLevelWrapper: HTMLElement | null = null;
    let fixedBannerEl: HTMLElement | null = null;

    while (cur && cur !== document.body && cur !== document.documentElement) {
      const tag = cur.tagName;
      if (tag === "HEADER" || tag === "MAIN" || tag === "FOOTER" || cur.id === "__next") {
        break;
      }

      const cs = window.getComputedStyle(cur);
      if (cs.position === "fixed" || cur.id.startsWith("AdsCore")) {
        cur.setAttribute("data-fwsf-ad-fixed", "true");
        if (cur.style.getPropertyValue("top") !== "0px") {
          cur.style.setProperty("top", "0px", "important");
        }
        if (cur.style.getPropertyValue("bottom") !== "auto") {
          cur.style.setProperty("bottom", "auto", "important");
        }
        if (cs.display !== "none" && cs.visibility !== "hidden") {
          fixedBannerEl = cur;
        }
      }

      if (cur.parentElement === document.body) {
        topLevelWrapper = cur;
      }
      cur = cur.parentElement;
    }

    if (topLevelWrapper) {
      topLevelWrapper.setAttribute("data-fwsf-ad-banner", "true");
      if (resizeObserver) {
        resizeObserver.observe(topLevelWrapper);
      }
      const wrapperStyle = window.getComputedStyle(topLevelWrapper);
      const wrapperRect = topLevelWrapper.getBoundingClientRect();
      if (
        wrapperStyle.display !== "none" &&
        wrapperStyle.visibility !== "hidden" &&
        wrapperRect.height > activeBannerHeight
      ) {
        activeBannerHeight = wrapperRect.height;
      }
    } else if (fixedBannerEl) {
      if (resizeObserver) {
        resizeObserver.observe(fixedBannerEl);
      }
      const fixedRect = fixedBannerEl.getBoundingClientRect();
      if (fixedRect.height > activeBannerHeight) {
        activeBannerHeight = fixedRect.height;
      }
    }
  });

  setAdPushPx(activeBannerHeight > 10 ? activeBannerHeight : 0);
}

/**
 * Loads AdsCoreLoader108998 on standard pages, places the injected ad banner
 * cleanly at the very top (pushing the header & page down with zero overlap,
 * matching AllSiteHub), and hides it immediately as soon as the user scrolls.
 * Keeps /support, /donate, /benefits, and admin routes 100% ad-free per AGENTS.md.
 */
export default function AdScripts() {
  const pathname = usePathname() || "";

  useEffect(() => {
    if (typeof window === "undefined") return;

    if (isAdFreePath(pathname)) {
      document.getElementById(ADS_CORE_SCRIPT_ID)?.remove();
      document.getElementById(ADS_OPTIMIZER_STYLE_ID)?.remove();
      document.documentElement.removeAttribute("data-fwsf-ad-hidden");
      document.documentElement.style.removeProperty("--fwsf-ad-push");
      document
        .querySelectorAll('[data-fwsf-ad-banner="true"], [data-fwsf-ad-fixed="true"]')
        .forEach((el) => el.remove());
      return;
    }

    // Inject non-overlapping top-banner + hide-on-scroll CSS
    if (!document.getElementById(ADS_OPTIMIZER_STYLE_ID)) {
      const style = document.createElement("style");
      style.id = ADS_OPTIMIZER_STYLE_ID;
      style.textContent = `
        html:not([data-fwsf-ad-hidden="true"]) body {
          padding-top: var(--fwsf-ad-push, 0px) !important;
          transition: padding-top 180ms cubic-bezier(0.22, 1, 0.36, 1) !important;
        }
        html[data-fwsf-ad-hidden="true"] body {
          padding-top: 0px !important;
          transition: padding-top 180ms cubic-bezier(0.22, 1, 0.36, 1) !important;
        }
        [data-fwsf-ad-banner="true"],
        [data-fwsf-ad-fixed="true"],
        div[id^="AdsCore"],
        div[id$="-top-scroll"],
        div[id$="-topscroll"] {
          position: fixed !important;
          top: 0px !important;
          bottom: auto !important;
          left: 0 !important;
          right: 0 !important;
          max-height: 220px !important;
          margin-left: auto !important;
          margin-right: auto !important;
          z-index: 45 !important;
          transition: transform 180ms cubic-bezier(0.22, 1, 0.36, 1), opacity 180ms ease !important;
          will-change: transform, opacity !important;
        }
        div[id*="top-scroll"] > div[id*="-shadow"],
        div[id*="topscroll"] > div[id*="-shadow"],
        div[id*="-top-scroll-shadow"],
        div[id*="-topscroll-shadow"] {
          background: transparent !important;
          background-color: transparent !important;
          box-shadow: none !important;
        }
        html[data-fwsf-ad-hidden="true"] [data-fwsf-ad-banner="true"],
        html[data-fwsf-ad-hidden="true"] [data-fwsf-ad-fixed="true"],
        html[data-fwsf-ad-hidden="true"] div[id^="AdsCore"],
        html[data-fwsf-ad-hidden="true"] div[id$="-top-scroll"],
        html[data-fwsf-ad-hidden="true"] div[id$="-topscroll"],
        html[data-fwsf-ad-hidden="true"] iframe[title="Ads-iframe"],
        html[data-fwsf-ad-hidden="true"] iframe[src*="adsboosters"] {
          transform: translate3d(0, -120%, 0) !important;
          opacity: 0 !important;
          visibility: hidden !important;
          pointer-events: none !important;
        }
      `;
      document.head.appendChild(style);
    }

    const syncScrollHide = () => {
      const y = window.scrollY;
      if (y > SCROLL_HIDE_Y) {
        document.documentElement.setAttribute("data-fwsf-ad-hidden", "true");
      } else if (y <= SCROLL_SHOW_Y) {
        document.documentElement.removeAttribute("data-fwsf-ad-hidden");
      }
    };

    let resizeRaf = 0;
    const resizeObserver = new ResizeObserver(() => {
      if (resizeRaf) return;
      resizeRaf = window.requestAnimationFrame(() => {
        resizeRaf = 0;
        tagAndPositionAdNodes(resizeObserver);
      });
    });

    syncScrollHide();
    tagAndPositionAdNodes(resizeObserver);

    let scrollRaf = 0;
    const onScroll = () => {
      if (scrollRaf) return;
      scrollRaf = window.requestAnimationFrame(() => {
        scrollRaf = 0;
        syncScrollHide();
      });
    };

    const onResize = () => {
      tagAndPositionAdNodes(resizeObserver);
    };

    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onResize, { passive: true });

    let observerRaf = 0;
    const observer = new MutationObserver(() => {
      if (observerRaf) return;
      observerRaf = window.requestAnimationFrame(() => {
        observerRaf = 0;
        tagAndPositionAdNodes(resizeObserver);
      });
    });
    observer.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["style", "class", "id"],
    });

    if (!document.getElementById(ADS_CORE_SCRIPT_ID)) {
      const script = document.createElement("script");
      script.id = ADS_CORE_SCRIPT_ID;
      script.type = "text/javascript";
      script.setAttribute("data-cfasync", "false");
      script.src = ADS_CORE_SCRIPT_SRC;
      script.async = true;
      document.body.appendChild(script);
    }

    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onResize);
      if (scrollRaf) window.cancelAnimationFrame(scrollRaf);
      if (resizeRaf) window.cancelAnimationFrame(resizeRaf);
      if (observerRaf) window.cancelAnimationFrame(observerRaf);
      observer.disconnect();
      resizeObserver.disconnect();
    };
  }, [pathname]);

  return null;
}
