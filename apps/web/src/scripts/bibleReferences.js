import { autoLinkBibleRefs } from "../lib/bible/autoLinkBibleRefs";
import { normalizeReference } from "../lib/bible/normalizeRef";
import { isSingleChapterBook } from "../lib/scriptureRanges";
import { setVerseText } from "./pluralYou.js";

function normalizeLookupKey(reference) {
  return normalizeReference(reference || "")
    .toLowerCase()
    .replace(/\u2013|\u2014/g, "-")
    .replace(/\s+/g, " ")
    .replace(/[;,]\s*$/g, "")
    .trim();
}

function getVerseFromLookup(reference) {
  const lookup = window.__bibleVerseLookup || {};
  return lookup[normalizeLookupKey(reference)] || null;
}

function parseChapterReference(reference) {
  const normalized = normalizeLookupKey(reference);
  const match = normalized.match(/^([1-3]?[a-z]{2,3})\s+(\d+)(?:-(\d+))?$/i);
  if (!match) {
    return null;
  }

  const bookCode = String(match[1] || "");
  if (isSingleChapterBook(bookCode)) {
    return null;
  }

  const chapter = Number.parseInt(String(match[2] || ""), 10);
  const chapterEnd = Number.parseInt(String(match[3] || match[2] || ""), 10);
  if (
    !bookCode ||
    !Number.isFinite(chapter) ||
    !Number.isFinite(chapterEnd) ||
    chapter < 1 ||
    chapterEnd < chapter
  ) {
    return null;
  }

  return { bookCode, chapter, chapterEnd };
}

function getChapterLinkInfo(reference) {
  const parsed = parseChapterReference(reference);
  if (!parsed) {
    return null;
  }

  const cleanReference = String(reference || "").replace(/[;,]\s*$/g, "").trim();
  return {
    href: `/bible/${parsed.bookCode}/${parsed.chapter}`,
    label: cleanReference || `${parsed.bookCode} ${parsed.chapter}`,
  };
}

function formatVersionLabel(version) {
  const normalized = String(version || "").trim().toLowerCase();
  if (!normalized) {
    return "BSB";
  }
  if (normalized === "berean standard bible" || normalized === "bsb") {
    return "BSB";
  }
  if (normalized === "king james version" || normalized === "kjv") {
    return "KJV";
  }
  return String(version).trim();
}

function getTooltipText(reference, verse) {
  if (!verse) {
    return "Verse not found.";
  }

  if (Array.isArray(verse.parts) && verse.parts.length > 0) {
    const partsText = verse.parts
      .map((part) => {
        const partReference = String(part?.reference || "").trim();
        const partText = String(part?.text || "").trim();
        const version = formatVersionLabel(part?.version);
        if (!partText) {
          return "";
        }

        return partReference
          ? `${partReference} (${version}) - ${partText}`
          : `${partText} (${version})`;
      })
      .filter(Boolean)
      .join(" ");

    if (partsText) {
      return `${reference} - ${partsText}`;
    }
  }

  return `${reference} - ${verse.text} (${formatVersionLabel(verse.version)})`;
}

// A link under the verse to read it in context in the Bible reader.
function appendReaderLink(tooltip, reference) {
  const match = normalizeLookupKey(reference).match(/^([1-3]?[a-z]{2,3})\s+(\d+)(?::(\d+))?/);
  if (!match) {
    return;
  }
  const link = document.createElement("a");
  link.className = "bible-tooltip-link";
  link.href = `/bible/${match[1]}/${match[2]}${match[3] ? `#verse-${match[3]}` : ""}`;
  link.target = "_blank";
  link.rel = "noopener";
  link.textContent = "Read in the Bible reader ↗";
  link.style.cssText = "display:block;margin-top:.4em;font-size:.85em";
  tooltip.append(link);
}

function ensureTooltip(element) {
  if (element.__tooltipElement) {
    const tooltip = element.__tooltipElement;
    positionTooltip(element, tooltip);
    tooltip.style.display = element.__tooltipActive ? "block" : "none";
    return;
  }

  const reference = String(element.dataset.ref || "");
  const verse = getVerseFromLookup(reference);
  const chapterLink = verse ? null : getChapterLinkInfo(reference);
  const tooltip = document.createElement("div");
  tooltip.className = "bible-tooltip";
  if (chapterLink) {
    const chapterLinkElement = document.createElement("a");
    chapterLinkElement.className = "bible-tooltip-link";
    chapterLinkElement.href = chapterLink.href;
    chapterLinkElement.target = "_blank";
    chapterLinkElement.rel = "noopener noreferrer";
    chapterLinkElement.textContent = `Open ${chapterLink.label} in Bible Reader`;
    tooltip.append(chapterLinkElement);
  } else {
    setVerseText(tooltip, getTooltipText(reference, verse));
    appendReaderLink(tooltip, reference);
  }
  // Leaving the reference waits a moment (see enhanceElement), so the mouse can reach the link.
  tooltip.addEventListener("mouseenter", () => clearTimeout(element.__tooltipHideTimer));
  tooltip.addEventListener("mouseleave", () => element.__tooltipLeave?.());
  document.body.appendChild(tooltip);

  element.__tooltipElement = tooltip;
  positionTooltip(element, tooltip);
  tooltip.style.display = element.__tooltipActive ? "block" : "none";
}

function positionTooltip(anchor, tooltip) {
  const rect = anchor.getBoundingClientRect();

  tooltip.style.visibility = "hidden";
  tooltip.style.display = "block";

  const tooltipWidth = tooltip.offsetWidth;
  const viewportWidth = window.innerWidth;
  let left = rect.left + window.scrollX;

  if (left + tooltipWidth > viewportWidth - 16) {
    left = viewportWidth - tooltipWidth - 16;
  }
  if (left < 16) {
    left = 16;
  }

  tooltip.style.left = `${left}px`;
  tooltip.style.top = `${rect.bottom + window.scrollY + 8}px`;
  tooltip.style.display = "none";
  tooltip.style.visibility = "visible";
}

function hideTooltip(element) {
  if (element.__tooltipElement) {
    element.__tooltipElement.style.display = "none";
  }
}

function enhanceElement(element) {
  if (element.dataset.bibleTooltipState === "ready") {
    return;
  }

  const reference = String(element.dataset.ref || "");
  const verse = getVerseFromLookup(reference);
  const chapterLink = verse ? null : getChapterLinkInfo(reference);

  if (chapterLink) {
    const openChapterLink = () => {
      window.open(chapterLink.href, "_blank", "noopener,noreferrer");
    };

    element.setAttribute("role", "link");
    element.setAttribute("tabindex", "0");
    element.style.cursor = "pointer";
    element.addEventListener("click", (event) => {
      event.preventDefault();
      openChapterLink();
    });
    element.addEventListener("keydown", (event) => {
      if (event.key !== "Enter" && event.key !== " ") {
        return;
      }
      event.preventDefault();
      openChapterLink();
    });
  }

  const handleEnter = () => {
    clearTimeout(element.__tooltipHideTimer);
    element.__tooltipActive = true;
    ensureTooltip(element);
  };

  const handleLeave = () => {
    clearTimeout(element.__tooltipHideTimer);
    element.__tooltipHideTimer = setTimeout(() => {
      element.__tooltipActive = false;
      hideTooltip(element);
    }, 250);
  };
  element.__tooltipLeave = handleLeave;

  element.addEventListener("mouseenter", handleEnter);
  element.addEventListener("focus", handleEnter);
  element.addEventListener("mouseleave", handleLeave);
  element.addEventListener("blur", handleLeave);
  element.dataset.bibleTooltipState = "ready";
}

function processScope(scope) {
  if (scope.dataset.bibleProcessed !== "true") {
    scope.innerHTML = autoLinkBibleRefs(scope.innerHTML);
    scope.dataset.bibleProcessed = "true";
  }

  scope.querySelectorAll(".bible-ref").forEach((element) => {
    enhanceElement(element);
  });
}

function scan() {
  document
    .querySelectorAll("[data-bible-autolink]")
    .forEach((scope) => processScope(scope));
}

export function initBibleReferences() {
  if (window.__bibleReferencesInitialized) {
    scan();
    return;
  }

  window.__bibleReferencesInitialized = true;
  document.addEventListener("astro:page-load", scan);

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", scan, { once: true });
  } else {
    scan();
  }
}
