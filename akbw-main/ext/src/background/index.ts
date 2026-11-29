import type { ContentResponse, PopupRequest } from "@/types/messages";
import type { PageCandidates } from "@/types/product";
import { pingTab, sendToTab } from "@/services/messaging";
import { getBulkJob, runBulk, startBulk, stopBulk } from "./bulk";

const EMPTY_CANDIDATES: PageCandidates = {
  title: [],
  price: [],
  description: [],
  images: [],
};

/** Chrome o'z sahifalarida (chrome://, Web Store, PDF ko'ruvchi) kengaytmaga ishlashga ruxsat bermaydi */
function isRestricted(url: string | undefined): boolean {
  return (
    !url ||
    /^(chrome|chrome-extension|edge|about|devtools|view-source):/i.test(url) ||
    /^https:\/\/(chromewebstore\.google\.com|chrome\.google\.com\/webstore)/i.test(url)
  );
}

async function flagBadge(tabId: number, title: string): Promise<void> {
  await chrome.action.setBadgeBackgroundColor({ tabId, color: "#dc2626" }).catch(() => {});
  await chrome.action.setBadgeText({ tabId, text: "!" }).catch(() => {});
  await chrome.action.setTitle({ tabId, title }).catch(() => {});
}

chrome.action.onClicked.addListener(async (tab) => {
  if (typeof tab.id !== "number") return;
  if (isRestricted(tab.url)) {
    // xato yozish o'rniga: belgida "!" va tushuntirish
    await flagBadge(tab.id, "AKBW Importer bu sahifada ishlamaydi (Chrome ichki sahifasi). Mahsulot sahifasini oching.");
    return;
  }
  try {
    await ensureContentScript(tab.id);
    await sendToTab(tab.id, { type: "TOGGLE_PANEL" });
    await chrome.action.setBadgeText({ tabId: tab.id, text: "" }).catch(() => {});
  } catch {
    await flagBadge(tab.id, "AKBW Importer bu sahifaga ulana olmadi. Sahifani yangilab (⟳) qayta bosing.");
  }
});

async function getActiveTabId(): Promise<number | null> {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  return tab?.id ?? null;
}

async function ensureContentScript(tabId: number): Promise<void> {
  const alive = await pingTab(tabId);
  if (alive) return;
  await chrome.scripting.executeScript({
    target: { tabId },
    files: ["content.js"],
  });
}

async function handleExtractCandidates(): Promise<ContentResponse> {
  const tabId = await getActiveTabId();
  if (tabId === null) {
    return { type: "EXTRACT_CANDIDATES_RESULT", candidates: EMPTY_CANDIDATES };
  }
  await ensureContentScript(tabId);
  const response = await sendToTab(tabId, { type: "EXTRACT_CANDIDATES" });
  if (response && response.type === "EXTRACT_CANDIDATES_RESULT") return response;
  return { type: "EXTRACT_CANDIDATES_RESULT", candidates: EMPTY_CANDIDATES };
}

chrome.runtime.onMessage.addListener(
  (
    message: PopupRequest,
    _sender,
    sendResponse: (response?: unknown) => void,
  ) => {
    switch (message.type) {
      case "EXTRACT_CANDIDATES":
        void handleExtractCandidates()
          .then(sendResponse)
          .catch(() => {
            sendResponse({
              type: "EXTRACT_CANDIDATES_RESULT",
              candidates: EMPTY_CANDIDATES,
            } satisfies ContentResponse);
          });
        return true; // keep the channel open for the async response
      case "BULK_START":
        void startBulk(message.urls, message.categoryIds)
          .then(() => sendResponse({ ok: true }))
          .catch((e: unknown) => sendResponse({ ok: false, message: e instanceof Error ? e.message : String(e) }));
        return true;
      case "BULK_STOP":
        void stopBulk().then(() => sendResponse({ ok: true }));
        return true;
      default:
        return false;
    }
  },
);

// Xizmat ishchisi uyg'onganda tugallanmagan ommaviy importni davom ettirish
void getBulkJob().then((job) => {
  if (job?.running) void runBulk();
});
