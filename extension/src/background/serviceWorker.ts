import type {
  ExtensionMessageResponse,
  ExtensionRuntimeMessage,
  ExtractedEmailThread,
} from '@mailcraft/shared';
import { apiClient } from '../shared/api';
import {
  clearAuthState,
  getActiveEmailSnapshot,
  getAuthState,
  setActiveEmailSnapshot,
  setAuthState,
  setStoredSettings,
} from '../shared/storage';

chrome.runtime.onInstalled.addListener(() => {
  if (chrome.sidePanel?.setPanelBehavior) {
    void chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: false });
  }
});

function extractTokenValue(
  result: string | chrome.identity.GetAuthTokenResult | undefined,
): string | undefined {
  if (typeof result === 'string') return result;
  return result?.token;
}

function getGoogleAccessTokenInteractive(): Promise<string> {
  return new Promise((resolve, reject) => {
    chrome.identity.getAuthToken({ interactive: true }, (result) => {
      if (chrome.runtime.lastError) {
        reject(new Error(chrome.runtime.lastError.message ?? 'Google sign-in failed.'));
        return;
      }
      const token = extractTokenValue(result);
      if (!token) {
        reject(new Error('Google did not return an access token.'));
        return;
      }
      resolve(token);
    });
  });
}

function removeCachedGoogleToken(token: string): Promise<void> {
  return new Promise((resolve) => {
    chrome.identity.removeCachedAuthToken({ token }, () => resolve());
  });
}

async function handleGoogleSignIn() {
  const accessToken = await getGoogleAccessTokenInteractive();
  try {
    const authResponse = await apiClient.authenticateWithGoogle({ accessToken });
    await setAuthState({
      token: authResponse.token,
      expiresAt: authResponse.expiresAt,
      user: authResponse.user,
    });
    await setStoredSettings(authResponse.settings);
    return authResponse;
  } catch (error) {
    await removeCachedGoogleToken(accessToken);
    throw error;
  }
}

async function handleGoogleSignOut() {
  await new Promise<void>((resolve) => {
    chrome.identity.getAuthToken({ interactive: false }, async (result) => {
      const token = extractTokenValue(result);
      if (token) {
        await removeCachedGoogleToken(token);
      }
      resolve();
    });
  });
  await clearAuthState();
}

async function getActiveGmailTab(): Promise<chrome.tabs.Tab | null> {
  const tabs = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
  const active = tabs[0];
  if (active && active.id && active.url?.startsWith('https://mail.google.com/')) {
    return active;
  }
  const gmailTabs = await chrome.tabs.query({ url: 'https://mail.google.com/*' });
  return gmailTabs[0] ?? null;
}

async function queryContentScriptEmail(tabId: number): Promise<ExtractedEmailThread | null> {
  try {
    const response = (await chrome.tabs.sendMessage(tabId, {
      type: 'GET_ACTIVE_EMAIL',
    } satisfies ExtensionRuntimeMessage)) as ExtensionMessageResponse<ExtractedEmailThread | null>;
    if (response?.ok) {
      await setActiveEmailSnapshot(response.data ?? null);
      return response.data ?? null;
    }
  } catch {
    // Content script may not be loaded on this tab yet
  }
  return getActiveEmailSnapshot();
}

chrome.runtime.onMessage.addListener(
  (
    message: ExtensionRuntimeMessage,
    sender,
    sendResponse: (response: ExtensionMessageResponse) => void,
  ) => {
    void (async () => {
      try {
        switch (message.type) {
          case 'ACTIVE_EMAIL_UPDATED': {
            await setActiveEmailSnapshot(message.payload);
            sendResponse({ ok: true });
            return;
          }

          case 'OPEN_SIDE_PANEL': {
            if (message.payload) {
              await setActiveEmailSnapshot(message.payload);
            }
            const tabId = sender.tab?.id;
            const windowId = sender.tab?.windowId;
            if (chrome.sidePanel?.open) {
              if (tabId !== undefined) {
                await chrome.sidePanel.open({ tabId });
              } else if (windowId !== undefined) {
                await chrome.sidePanel.open({ windowId });
              }
            }
            sendResponse({ ok: true });
            return;
          }

          case 'GET_ACTIVE_EMAIL': {
            const tab = await getActiveGmailTab();
            if (tab?.id) {
              const extracted = await queryContentScriptEmail(tab.id);
              sendResponse({ ok: true, data: extracted });
              return;
            }
            const cached = await getActiveEmailSnapshot();
            sendResponse({ ok: true, data: cached });
            return;
          }

          case 'INSERT_REPLY_DRAFT': {
            const tab = await getActiveGmailTab();
            if (!tab?.id) {
              sendResponse({
                ok: false,
                error: 'No active Gmail tab found. Open an email thread in Gmail first.',
              });
              return;
            }
            const result = (await chrome.tabs.sendMessage(tab.id, message)) as ExtensionMessageResponse;
            sendResponse(result);
            return;
          }

          case 'GOOGLE_SIGN_IN': {
            const authResponse = await handleGoogleSignIn();
            sendResponse({ ok: true, data: authResponse });
            return;
          }

          case 'GOOGLE_SIGN_OUT': {
            await handleGoogleSignOut();
            sendResponse({ ok: true });
            return;
          }

          case 'GET_AUTH_STATE': {
            const auth = await getAuthState();
            sendResponse({ ok: true, data: auth });
            return;
          }

          default:
            sendResponse({ ok: false, error: 'Unsupported message type.' });
        }
      } catch (error) {
        sendResponse({
          ok: false,
          error: error instanceof Error ? error.message : 'Unexpected background error.',
        });
      }
    })();

    return true;
  },
);
