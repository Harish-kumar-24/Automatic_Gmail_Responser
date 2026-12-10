import type { ExtractedEmailThread, ThreadMessage } from '@mailcraft/shared';

const INJECTED_BUTTON_ATTR = 'data-mailcraft-generate-btn';
const INJECTED_CONTAINER_ATTR = 'data-mailcraft-toolbar-slot';

function cleanText(raw: string | null | undefined): string {
  if (!raw) return '';
  return raw.replace(/\u00a0/g, ' ').replace(/\n{3,}/g, '\n\n').trim();
}

function extractMessageBodyWithoutQuotes(messageEl: Element): string {
  const bodyEl =
    messageEl.querySelector<HTMLElement>('div.a3s.aiL') ??
    messageEl.querySelector<HTMLElement>('div.a3s');

  if (!bodyEl) {
    return '';
  }

  const clone = bodyEl.cloneNode(true) as HTMLElement;
  // Strip quoted previous messages so each ThreadMessage captures only its own content
  const quotedNodes = clone.querySelectorAll('.gmail_quote, .gmail_extra, blockquote[type="cite"]');
  quotedNodes.forEach((node) => node.remove());

  return cleanText(clone.innerText || clone.textContent);
}

function extractSenderFromMessage(messageEl: Element): { name: string; email?: string } {
  const senderEl =
    messageEl.querySelector<HTMLElement>('span.gD[email]') ??
    messageEl.querySelector<HTMLElement>('span.gD') ??
    messageEl.querySelector<HTMLElement>('h3 span[email]');

  if (!senderEl) {
    return { name: 'Unknown Sender' };
  }

  const email = senderEl.getAttribute('email') ?? undefined;
  const name =
    cleanText(senderEl.getAttribute('name')) ||
    cleanText(senderEl.textContent) ||
    email ||
    'Unknown Sender';

  return { name, email };
}

function extractTimestampFromMessage(messageEl: Element): string | undefined {
  const timeEl =
    messageEl.querySelector<HTMLElement>('span.g3') ??
    messageEl.querySelector<HTMLElement>('td.gH span[title]');
  const title = cleanText(timeEl?.getAttribute('title'));
  const text = cleanText(timeEl?.textContent);
  return title || text || undefined;
}

export function extractOpenGmailThread(): ExtractedEmailThread | null {
  const subjectEl =
    document.querySelector<HTMLElement>('h2.hP') ??
    document.querySelector<HTMLElement>('[data-thread-perm-id] h2') ??
    document.querySelector<HTMLElement>('div.ha h2');

  const messageContainers = Array.from(
    document.querySelectorAll<HTMLElement>('div.adn.ads, div[data-message-id]'),
  );

  // Deduplicate nested matches and keep only containers that hold readable body text
  const uniqueMessages: ThreadMessage[] = [];
  const seenSignatures = new Set<string>();

  for (const container of messageContainers) {
    const body = extractMessageBodyWithoutQuotes(container);
    if (!body) continue;

    const { name, email } = extractSenderFromMessage(container);
    const timestamp = extractTimestampFromMessage(container);
    const dedupeKey = `${email ?? name}::${timestamp ?? ''}::${body.slice(0, 80)}`;
    if (seenSignatures.has(dedupeKey)) continue;
    seenSignatures.add(dedupeKey);

    uniqueMessages.push({
      sender: name,
      senderEmail: email,
      timestamp,
      body,
    });
  }

  if (uniqueMessages.length === 0) {
    return null;
  }

  const latestMessage = uniqueMessages[uniqueMessages.length - 1];
  const previousMessages = uniqueMessages.slice(0, -1);
  const subject = cleanText(subjectEl?.textContent) || '(No Subject)';
  const threadId =
    document
      .querySelector<HTMLElement>('[data-thread-perm-id]')
      ?.getAttribute('data-thread-perm-id') ?? undefined;

  return {
    threadId,
    subject,
    sender: latestMessage.senderEmail
      ? `${latestMessage.sender} <${latestMessage.senderEmail}>`
      : latestMessage.sender,
    senderEmail: latestMessage.senderEmail,
    emailBody: latestMessage.body,
    threadContext: previousMessages,
    extractedAt: new Date().toISOString(),
  };
}

function findActiveReplyTextbox(): HTMLElement | null {
  const candidates = Array.from(
    document.querySelectorAll<HTMLElement>(
      'div[role="textbox"][aria-label*="Message Body"], div.Am.Al.editable[contenteditable="true"], div[g_editable="true"][contenteditable="true"]',
    ),
  );

  return (
    candidates.find((el) => {
      const rect = el.getBoundingClientRect();
      return rect.width > 0 && rect.height > 0;
    }) ?? null
  );
}

function findGmailReplyTrigger(): HTMLElement | null {
  return (
    document.querySelector<HTMLElement>('span.ams.bkH') ??
    document.querySelector<HTMLElement>('div[role="button"][aria-label="Reply"]') ??
    document.querySelector<HTMLElement>('div[role="button"][data-tooltip^="Reply"]')
  );
}

async function waitForReplyTextbox(timeoutMs = 2500): Promise<HTMLElement | null> {
  const immediate = findActiveReplyTextbox();
  if (immediate) return immediate;

  const trigger = findGmailReplyTrigger();
  if (trigger) {
    trigger.click();
  }

  const startedAt = Date.now();
  while (Date.now() - startedAt < timeoutMs) {
    await new Promise((resolve) => setTimeout(resolve, 100));
    const found = findActiveReplyTextbox();
    if (found) return found;
  }

  return null;
}

export async function insertDraftIntoGmailReplyBox(
  draftText: string,
): Promise<{ ok: boolean; error?: string }> {
  const textbox = await waitForReplyTextbox();
  if (!textbox) {
    return {
      ok: false,
      error: 'Could not locate an open Gmail reply box. Click Reply in Gmail and try again.',
    };
  }

  textbox.focus();

  // Safely build DOM paragraph nodes from plain text without using innerHTML
  const fragment = document.createDocumentFragment();
  const lines = draftText.replace(/\r\n/g, '\n').split('\n');
  for (const line of lines) {
    const lineDiv = document.createElement('div');
    if (line.length === 0) {
      lineDiv.appendChild(document.createElement('br'));
    } else {
      lineDiv.appendChild(document.createTextNode(line));
    }
    fragment.appendChild(lineDiv);
  }

  textbox.replaceChildren(fragment);

  textbox.dispatchEvent(new InputEvent('input', { bubbles: true, data: draftText }));
  textbox.dispatchEvent(new Event('change', { bubbles: true }));

  return { ok: true };
}

function createGenerateReplyButton(onClick: () => void): HTMLButtonElement {
  const button = document.createElement('button');
  button.type = 'button';
  button.setAttribute(INJECTED_BUTTON_ATTR, 'true');
  button.textContent = 'Generate Reply';
  button.title = 'Draft an AI reply with MailCraft';

  Object.assign(button.style, {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '6px',
    height: '34px',
    padding: '0 14px',
    marginLeft: '8px',
    borderRadius: '18px',
    border: '1px solid #cbd5e1',
    backgroundColor: '#0f172a',
    color: '#f8fafc',
    fontFamily: "'Google Sans', Roboto, -apple-system, BlinkMacSystemFont, sans-serif",
    fontSize: '13px',
    fontWeight: '500',
    cursor: 'pointer',
    lineHeight: '1',
    whiteSpace: 'nowrap',
  });

  button.addEventListener('mouseenter', () => {
    button.style.backgroundColor = '#1e293b';
  });
  button.addEventListener('mouseleave', () => {
    button.style.backgroundColor = '#0f172a';
  });
  button.addEventListener('click', (event) => {
    event.preventDefault();
    event.stopPropagation();
    onClick();
  });

  return button;
}

export function injectGenerateReplyButtons(onTrigger: () => void): void {
  const hasOpenThread = Boolean(
    document.querySelector('h2.hP') && document.querySelector('div.adn.ads, div[data-message-id]'),
  );
  if (!hasOpenThread) return;

  // 1. Inject near the bottom Reply / Forward bar when reply box is closed
  const replyActionBars = document.querySelectorAll<HTMLElement>('div.amn');
  replyActionBars.forEach((bar) => {
    if (bar.querySelector(`[${INJECTED_BUTTON_ATTR}="true"]`)) return;
    const btn = createGenerateReplyButton(onTrigger);
    bar.appendChild(btn);
  });

  // 2. Inject inside open compose/reply toolbars next to the Send button row
  const composeToolbars = document.querySelectorAll<HTMLElement>('tr.btC');
  composeToolbars.forEach((row) => {
    if (row.querySelector(`[${INJECTED_BUTTON_ATTR}="true"]`)) return;
    const sendCell = row.querySelector<HTMLElement>('td.gU.Up');
    if (!sendCell) return;

    const slot = document.createElement('td');
    slot.setAttribute(INJECTED_CONTAINER_ATTR, 'true');
    slot.style.verticalAlign = 'middle';
    slot.appendChild(createGenerateReplyButton(onTrigger));
    sendCell.insertAdjacentElement('afterend', slot);
  });
}
