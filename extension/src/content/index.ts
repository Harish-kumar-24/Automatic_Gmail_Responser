import type {
  ExtensionMessageResponse,
  ExtensionRuntimeMessage,
} from '@mailcraft/shared';
import {
  extractOpenGmailThread,
  injectGenerateReplyButtons,
  insertDraftIntoGmailReplyBox,
} from './gmailDom';

let lastSnapshotSignature = '';
let scanTimer: number | null = null;

function syncOpenEmailSnapshot(force = false): void {
  const extracted = extractOpenGmailThread();
  const nextSignature = extracted
    ? `${extracted.subject}::${extracted.sender}::${extracted.emailBody.slice(0, 120)}::${extracted.threadContext.length}`
    : '';

  if (!force && nextSignature === lastSnapshotSignature) {
    return;
  }

  lastSnapshotSignature = nextSignature;
  void chrome.runtime
    .sendMessage({
      type: 'ACTIVE_EMAIL_UPDATED',
      payload: extracted,
    } satisfies ExtensionRuntimeMessage)
    .catch(() => {
      // Ignore transient errors if service worker is waking up
    });
}

function handleTriggerClick(): void {
  const extracted = extractOpenGmailThread();
  void chrome.runtime.sendMessage({
    type: 'OPEN_SIDE_PANEL',
    payload: extracted ?? undefined,
  } satisfies ExtensionRuntimeMessage);
}

function runDomScan(): void {
  injectGenerateReplyButtons(handleTriggerClick);
  syncOpenEmailSnapshot(false);
}

function scheduleDomScan(): void {
  if (scanTimer !== null) {
    window.clearTimeout(scanTimer);
  }
  scanTimer = window.setTimeout(() => {
    scanTimer = null;
    runDomScan();
  }, 250);
}

chrome.runtime.onMessage.addListener(
  (
    message: ExtensionRuntimeMessage,
    _sender,
    sendResponse: (response: ExtensionMessageResponse) => void,
  ) => {
    if (message.type === 'GET_ACTIVE_EMAIL') {
      const extracted = extractOpenGmailThread();
      sendResponse({ ok: true, data: extracted });
      return false;
    }

    if (message.type === 'INSERT_REPLY_DRAFT') {
      void insertDraftIntoGmailReplyBox(message.payload.draft).then((result) => {
        sendResponse(result);
      });
      return true;
    }

    return false;
  },
);

const observer = new MutationObserver(() => {
  scheduleDomScan();
});

observer.observe(document.body, {
  childList: true,
  subtree: true,
});

window.addEventListener('hashchange', () => {
  scheduleDomScan();
});

runDomScan();
