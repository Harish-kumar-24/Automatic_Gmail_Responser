import {
  Check,
  Copy,
  FileCode2,
  FolderTree,
  History,
  Mail,
  RefreshCw,
  Send,
  Settings,
  ShieldCheck,
  Terminal,
} from 'lucide-react';
import { useState } from 'react';

type Tone = 'Formal' | 'Friendly' | 'Concise' | 'Apologetic';
type Length = 'Short' | 'Medium' | 'Detailed';
type ActiveView = 'simulator' | 'architecture' | 'setup';

interface SampleEmail {
  id: string;
  sender: string;
  senderEmail: string;
  subject: string;
  time: string;
  threadCount: number;
  previousMessage?: {
    sender: string;
    time: string;
    body: string;
  };
  body: string;
  intent: 'meeting request' | 'complaint' | 'inquiry';
  priority: 'low' | 'medium' | 'high';
}

const SAMPLE_EMAILS: SampleEmail[] = [
  {
    id: 'msg-1',
    sender: 'Claire Bennett',
    senderEmail: 'claire.bennett@northstar.io',
    subject: 'Q2 Product Onboarding & Integration Timeline',
    time: '10:24 AM',
    threadCount: 2,
    previousMessage: {
      sender: 'You',
      time: 'Yesterday, 4:15 PM',
      body: 'Thanks for sending over the sandbox credentials. Our engineering team is reviewing the webhook payload spec this afternoon.',
    },
    body: 'Hi there,\n\nCould we schedule a 30-minute technical sync later this week to finalize the rollout schedule? Also, could you confirm whether SSO via SAML 2.0 is included in the initial phase or scheduled for Phase 2?\n\nBest,\nClaire',
    intent: 'meeting request',
    priority: 'medium',
  },
  {
    id: 'msg-2',
    sender: 'Marcus Rivera',
    senderEmail: 'mrivera@clientcorp.com',
    subject: 'Delayed invoice #4821 and missing PO reference',
    time: '9:05 AM',
    threadCount: 1,
    body: 'Hello,\n\nWe still have not received the corrected invoice #4821 with our updated PO number. Our finance cutoff is Friday at 5 PM, and we cannot process payment until the revised PDF arrives.\n\nPlease advise as soon as possible.\n\nMarcus',
    intent: 'complaint',
    priority: 'high',
  },
  {
    id: 'msg-3',
    sender: 'Elena Rostova',
    senderEmail: 'elena@designpartners.co',
    subject: 'Speaker availability for Design Systems Summit',
    time: 'Yesterday',
    threadCount: 1,
    body: 'Hi!\n\nWe would love to invite you to join a 20-minute fireside chat on AI workflow tooling in October. Would you be open to learning more about the format and honorarium details?\n\nWarmly,\nElena',
    intent: 'inquiry',
    priority: 'low',
  },
];

const TONES: Tone[] = ['Formal', 'Friendly', 'Concise', 'Apologetic'];
const LENGTHS: Length[] = ['Short', 'Medium', 'Detailed'];
const LANGUAGES = ['English', 'Spanish', 'French', 'German', 'Portuguese'];

function composeSimulatedDraft(params: {
  email: SampleEmail;
  tone: Tone;
  length: Length;
  instructions: string;
  signature: string;
  language: string;
}): string {
  const firstName = params.email.sender.split(' ')[0];
  const note = params.instructions.trim();

  const greetingByTone: Record<Tone, string> = {
    Formal: `Dear ${firstName},`,
    Friendly: `Hi ${firstName},`,
    Concise: `Hi ${firstName},`,
    Apologetic: `Hi ${firstName},`,
  };

  let core = '';
  if (params.email.id === 'msg-1') {
    if (params.tone === 'Concise' || params.length === 'Short') {
      core =
        'I would be glad to join a 30-minute technical sync on [date] at [time]. Regarding SAML 2.0 SSO, let me confirm [phase status] with our platform team and follow up before our call.';
    } else if (params.tone === 'Formal') {
      core =
        'Thank you for following up on the onboarding timeline. I would be pleased to schedule a 30-minute technical sync on [date] at [time]—please let me know if that works on your calendar.\n\nRegarding SAML 2.0 SSO, I am confirming whether it is included in Phase 1 or Phase 2 and will share the exact scope [detail] prior to our meeting.';
    } else if (params.tone === 'Apologetic') {
      core =
        'Thank you for your patience as we wrap up our spec review. Apologies for any delay in confirming the timeline—I am available for a 30-minute technical sync on [date] at [time].\n\nI am double-checking the SAML 2.0 SSO rollout status [phase detail] so we can give you a definitive answer during the call.';
    } else {
      core =
        'Thanks for reaching out! I would love to hop on a 30-minute technical sync later this week—would [date] at [time] work for you?\n\nAs for SAML 2.0 SSO, I am checking with our engineering lead to confirm whether it ships in the initial phase or Phase 2 and will confirm [detail] shortly.';
    }
  } else if (params.email.id === 'msg-2') {
    core =
      params.tone === 'Apologetic'
        ? 'I sincerely apologize for the delay and the missing PO reference on invoice #4821. I have flagged this with our billing team right away so we can send the corrected PDF with [PO number] well ahead of your Friday 5 PM cutoff.'
        : 'Thank you for letting us know about invoice #4821. Our billing team is updating the document with [PO number] now and will send the revised PDF by [time] so it clears well before your Friday 5 PM cutoff.';
  } else {
    core =
      'Thank you for the invitation to the Design Systems Summit! A 20-minute fireside chat sounds great. Could you share [format details], [proposed dates], and the honorarium overview so I can review my October schedule?';
  }

  if (params.length === 'Detailed' && !core.includes('\n\n')) {
    core +=
      '\n\nPlease let me know if there are any additional materials or agenda items you would like me to prepare in advance.';
  }

  if (note) {
    core += `\n\n[Applied instruction: ${note}]`;
  }

  if (params.language !== 'English') {
    core = `[Drafted in ${params.language}]\n\n${core}`;
  }

  const sig = params.signature.trim();
  return sig
    ? `${greetingByTone[params.tone]}\n\n${core}\n\n${sig}`
    : `${greetingByTone[params.tone]}\n\n${core}\n\nBest regards,\nAlex`;
}

const BACKEND_ROUTES = [
  {
    method: 'POST',
    path: '/api/auth/google',
    auth: 'Public',
    purpose: 'Verifies Google ID/access token, upserts User & default UserSettings, issues JWT.',
  },
  {
    method: 'POST',
    path: '/api/replies/generate',
    auth: 'Bearer JWT',
    purpose: 'Validates thread payload, calls Claude with structured JSON schema, returns draft/intent/priority.',
  },
  {
    method: 'GET',
    path: '/api/replies/history',
    auth: 'Bearer JWT',
    purpose: 'Returns recent generated drafts when privacy setting saveHistory is enabled.',
  },
  {
    method: 'DELETE',
    path: '/api/replies/history',
    auth: 'Bearer JWT',
    purpose: 'Purges stored reply history for the authenticated user.',
  },
  {
    method: 'GET / PUT',
    path: '/api/settings',
    auth: 'Bearer JWT',
    purpose: 'Reads or updates defaultTone, defaultLength, signature, language, and saveHistory.',
  },
];

export default function App() {
  const [activeView, setActiveView] = useState<ActiveView>('simulator');
  const [selectedEmailId, setSelectedEmailId] = useState<string>(SAMPLE_EMAILS[0].id);
  const [panelOpen, setPanelOpen] = useState(true);
  const [showOptions, setShowOptions] = useState(false);

  const [tone, setTone] = useState<Tone>('Friendly');
  const [length, setLength] = useState<Length>('Medium');
  const [instructions, setInstructions] = useState('');
  const [language, setLanguage] = useState('English');
  const [signature, setSignature] = useState('Best regards,\nAlex Mercer\nHead of Operations');
  const [saveHistory, setSaveHistory] = useState(true);

  const [draft, setDraft] = useState<string>(() =>
    composeSimulatedDraft({
      email: SAMPLE_EMAILS[0],
      tone: 'Friendly',
      length: 'Medium',
      instructions: '',
      signature: 'Best regards,\nAlex Mercer\nHead of Operations',
      language: 'English',
    }),
  );
  const [gmailReplyBox, setGmailReplyBox] = useState('');
  const [copied, setCopied] = useState(false);
  const [insertedNotice, setInsertedNotice] = useState(false);

  const activeEmail =
    SAMPLE_EMAILS.find((item) => item.id === selectedEmailId) ?? SAMPLE_EMAILS[0];

  const handleSelectEmail = (email: SampleEmail) => {
    setSelectedEmailId(email.id);
    setGmailReplyBox('');
    setInsertedNotice(false);
    setDraft(
      composeSimulatedDraft({
        email,
        tone,
        length,
        instructions,
        signature,
        language,
      }),
    );
  };

  const handleRegenerate = () => {
    setInsertedNotice(false);
    setDraft(
      composeSimulatedDraft({
        email: activeEmail,
        tone,
        length,
        instructions,
        signature,
        language,
      }),
    );
  };

  const handleCopy = async () => {
    if (!draft.trim()) return;
    await navigator.clipboard.writeText(draft);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1600);
  };

  const handleInsertIntoGmail = () => {
    setGmailReplyBox(draft);
    setInsertedNotice(true);
    window.setTimeout(() => setInsertedNotice(false), 2500);
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-8 px-6 py-4">
          <a
            href="#simulator"
            onClick={(e) => {
              e.preventDefault();
              setActiveView('simulator');
            }}
            className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            MailCraft
          </a>

          <nav className="flex items-center gap-6 text-sm font-medium text-slate-600">
            <button
              type="button"
              onClick={() => setActiveView('simulator')}
              className={`transition-colors whitespace-nowrap shrink-0 ${
                activeView === 'simulator'
                  ? 'text-slate-900 underline underline-offset-8'
                  : 'hover:text-slate-900'
              }`}
            >
              Interactive Simulator
            </button>
            <button
              type="button"
              onClick={() => setActiveView('architecture')}
              className={`transition-colors whitespace-nowrap shrink-0 ${
                activeView === 'architecture'
                  ? 'text-slate-900 underline underline-offset-8'
                  : 'hover:text-slate-900'
              }`}
            >
              Monorepo & API
            </button>
            <button
              type="button"
              onClick={() => setActiveView('setup')}
              className={`transition-colors whitespace-nowrap shrink-0 ${
                activeView === 'setup'
                  ? 'text-slate-900 underline underline-offset-8'
                  : 'hover:text-slate-900'
              }`}
            >
              Setup Checklist
            </button>
          </nav>

          <button
            type="button"
            onClick={() => setActiveView('setup')}
            className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-slate-800 whitespace-nowrap shrink-0"
          >
            Load in Chrome
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-6 py-8">
        {activeView === 'simulator' && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-5">
              <div className="max-w-2xl space-y-1.5">
                <h1 className="text-2xl font-bold tracking-tight text-slate-900">
                  Gmail Extension & Side Panel Preview
                </h1>
                <p className="text-sm text-slate-600">
                  Preview how the Chrome Manifest V3 content script reads an open Gmail thread,
                  injects the Generate Reply trigger, and inserts an editable Claude draft into the
                  reply box without sending anything automatically.
                </p>
              </div>

              <div className="flex items-center gap-1 rounded-lg bg-slate-200/70 p-1">
                {SAMPLE_EMAILS.map((item, idx) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelectEmail(item)}
                    className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                      selectedEmailId === item.id
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Thread {idx + 1} · {item.intent}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
              {/* Simulated Gmail Thread Viewport */}
              <div className="rounded-xl border border-slate-200 bg-white lg:col-span-7">
                <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
                  <div className="flex items-center gap-2 text-xs text-slate-500">
                    <Mail className="h-4 w-4 text-slate-700" />
                    <span>mail.google.com</span>
                    <span aria-hidden="true">·</span>
                    <span>{activeEmail.threadCount} messages</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setPanelOpen(true);
                      handleRegenerate();
                    }}
                    className="rounded-full border border-slate-300 bg-slate-900 px-3.5 py-1.5 text-xs font-medium text-white transition-colors hover:bg-slate-800 whitespace-nowrap"
                  >
                    Generate Reply
                  </button>
                </div>

                <div className="space-y-5 p-6">
                  <h2 className="text-lg font-semibold text-slate-900">
                    {activeEmail.subject}
                  </h2>

                  {activeEmail.previousMessage && (
                    <div className="space-y-1.5 border-b border-slate-100 pb-4 text-xs text-slate-500">
                      <div className="flex items-center justify-between">
                        <span className="font-medium text-slate-700">
                          {activeEmail.previousMessage.sender}
                        </span>
                        <span className="tabular-nums">{activeEmail.previousMessage.time}</span>
                      </div>
                      <p className="leading-relaxed">{activeEmail.previousMessage.body}</p>
                    </div>
                  )}

                  <div className="space-y-3">
                    <div className="flex items-center justify-between text-xs">
                      <div>
                        <span className="font-semibold text-slate-900">
                          {activeEmail.sender}
                        </span>{' '}
                        <span className="text-slate-500">&lt;{activeEmail.senderEmail}&gt;</span>
                      </div>
                      <span className="text-slate-500 tabular-nums">{activeEmail.time}</span>
                    </div>
                    <p className="whitespace-pre-line text-sm leading-relaxed text-slate-800">
                      {activeEmail.body}
                    </p>
                  </div>

                  {/* Gmail Reply Compose Area */}
                  <div className="space-y-3 border-t border-slate-200 pt-5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-medium text-slate-600">
                        Gmail Reply Box (User reviews before clicking Send)
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setPanelOpen(true);
                          handleRegenerate();
                        }}
                        className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
                      >
                        Generate Reply
                      </button>
                    </div>

                    <textarea
                      rows={7}
                      value={gmailReplyBox}
                      onChange={(e) => setGmailReplyBox(e.target.value)}
                      placeholder='Click "Insert into Gmail" in the side panel to populate this reply box...'
                      className="w-full rounded-lg border border-slate-200 bg-slate-50 p-3.5 text-sm leading-relaxed text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:bg-white focus:outline-none"
                    />

                    <div className="flex items-center justify-between">
                      <span className="text-xs text-slate-500">
                        {insertedNotice
                          ? 'Draft inserted into Gmail reply box.'
                          : 'Manual send only — MailCraft never sends emails automatically.'}
                      </span>
                      <button
                        type="button"
                        disabled={!gmailReplyBox.trim()}
                        onClick={() => setGmailReplyBox('')}
                        className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40"
                      >
                        Clear Box
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              {/* Simulated Extension Side Panel */}
              <aside className="rounded-xl border border-slate-200 bg-white lg:col-span-5">
                <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
                  <div className="flex items-center gap-2">
                    <div className="flex h-7 w-7 items-center justify-center rounded-md bg-slate-900 text-white">
                      <Mail className="h-4 w-4" />
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-slate-900">
                        {showOptions ? 'Extension Options' : 'MailCraft Side Panel'}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        alex@acme.io · Claude 3.7 Sonnet
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => setShowOptions((prev) => !prev)}
                      className={`rounded-md p-1.5 transition-colors ${
                        showOptions
                          ? 'bg-slate-900 text-white'
                          : 'text-slate-500 hover:bg-slate-100 hover:text-slate-900'
                      }`}
                      aria-label="Toggle options view"
                    >
                      <Settings className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setPanelOpen((prev) => !prev)}
                      className="rounded-md px-2 py-1 text-xs font-medium text-slate-600 hover:bg-slate-100"
                    >
                      {panelOpen ? 'Collapse' : 'Expand'}
                    </button>
                  </div>
                </div>

                {panelOpen && (
                  <div className="space-y-4 p-4">
                    {showOptions ? (
                      <div className="space-y-4">
                        <div className="space-y-1.5">
                          <label className="block text-xs font-medium text-slate-600">
                            Default Language
                          </label>
                          <select
                            value={language}
                            onChange={(e) => setLanguage(e.target.value)}
                            className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900"
                          >
                            {LANGUAGES.map((lang) => (
                              <option key={lang} value={lang}>
                                {lang}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div className="space-y-1.5">
                          <label className="block text-xs font-medium text-slate-600">
                            Default Signature
                          </label>
                          <textarea
                            rows={3}
                            value={signature}
                            onChange={(e) => setSignature(e.target.value)}
                            className="w-full rounded-lg border border-slate-200 bg-slate-50 p-2.5 text-xs text-slate-900"
                          />
                        </div>

                        <label className="flex items-center justify-between rounded-lg border border-slate-200 p-3">
                          <span className="text-xs font-medium text-slate-700">
                            Save reply history to PostgreSQL
                          </span>
                          <input
                            type="checkbox"
                            checked={saveHistory}
                            onChange={(e) => setSaveHistory(e.target.checked)}
                            className="h-4 w-4 rounded border-slate-300 text-slate-900"
                          />
                        </label>

                        <button
                          type="button"
                          onClick={() => {
                            setShowOptions(false);
                            handleRegenerate();
                          }}
                          className="w-full rounded-lg bg-slate-900 px-4 py-2 text-xs font-medium text-white hover:bg-slate-800"
                        >
                          Apply & Return to Composer
                        </button>
                      </div>
                    ) : (
                      <>
                        <div className="space-y-1.5">
                          <label className="block text-xs font-medium text-slate-600">Tone</label>
                          <div className="grid grid-cols-4 gap-1 rounded-lg bg-slate-100 p-1">
                            {TONES.map((item) => (
                              <button
                                key={item}
                                type="button"
                                onClick={() => setTone(item)}
                                className={`rounded-md px-2 py-1.5 text-xs font-medium transition-colors ${
                                  tone === item
                                    ? 'bg-white text-slate-900 shadow-xs'
                                    : 'text-slate-600 hover:text-slate-900'
                                }`}
                              >
                                {item}
                              </button>
                            ))}
                          </div>
                        </div>

                        <div className="space-y-1.5">
                          <label className="block text-xs font-medium text-slate-600">
                            Length
                          </label>
                          <div className="grid grid-cols-3 gap-1 rounded-lg bg-slate-100 p-1">
                            {LENGTHS.map((item) => (
                              <button
                                key={item}
                                type="button"
                                onClick={() => setLength(item)}
                                className={`rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors ${
                                  length === item
                                    ? 'bg-white text-slate-900 shadow-xs'
                                    : 'text-slate-600 hover:text-slate-900'
                                }`}
                              >
                                {item}
                              </button>
                            ))}
                          </div>
                        </div>

                        <div className="space-y-1.5">
                          <label className="block text-xs font-medium text-slate-600">
                            Extra instructions (optional)
                          </label>
                          <input
                            type="text"
                            value={instructions}
                            onChange={(e) => setInstructions(e.target.value)}
                            placeholder="e.g., decline politely or propose Thursday"
                            className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:bg-white focus:outline-none"
                          />
                        </div>

                        <button
                          type="button"
                          onClick={handleRegenerate}
                          className="flex w-full items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-slate-800"
                        >
                          <RefreshCw className="h-3.5 w-3.5" />
                          <span>Regenerate Draft</span>
                        </button>

                        <div className="space-y-2 border-t border-slate-200 pt-3">
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-medium text-slate-700">
                              Editable Draft
                            </span>
                            <span className="text-[11px] text-slate-500">
                              {activeEmail.intent} · {activeEmail.priority} priority
                            </span>
                          </div>

                          <textarea
                            rows={8}
                            value={draft}
                            onChange={(e) => setDraft(e.target.value)}
                            className="w-full rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs leading-relaxed text-slate-900 focus:border-slate-900 focus:bg-white focus:outline-none"
                          />

                          <div className="grid grid-cols-2 gap-2">
                            <button
                              type="button"
                              onClick={() => void handleCopy()}
                              className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                            >
                              {copied ? (
                                <>
                                  <Check className="h-3.5 w-3.5 text-emerald-600" />
                                  <span>Copied</span>
                                </>
                              ) : (
                                <>
                                  <Copy className="h-3.5 w-3.5" />
                                  <span>Copy</span>
                                </>
                              )}
                            </button>

                            <button
                              type="button"
                              onClick={handleInsertIntoGmail}
                              className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-slate-900 px-3 py-2 text-xs font-medium text-white hover:bg-slate-800"
                            >
                              <Send className="h-3.5 w-3.5" />
                              <span>Insert into Gmail</span>
                            </button>
                          </div>

                          <p className="flex items-center gap-1.5 text-[11px] text-slate-500">
                            <History className="h-3.5 w-3.5 shrink-0" />
                            <span>
                              {saveHistory
                                ? 'History storage enabled in Options.'
                                : 'Privacy mode active — history is not stored.'}
                            </span>
                          </p>
                        </div>
                      </>
                    )}
                  </div>
                )}
              </aside>
            </div>
          </div>
        )}

        {activeView === 'architecture' && (
          <div className="space-y-8">
            <div className="space-y-1.5 border-b border-slate-200 pb-5">
              <h1 className="text-2xl font-bold tracking-tight text-slate-900">
                Monorepo Architecture & API Surface
              </h1>
              <p className="text-sm text-slate-600">
                TypeScript packages across /shared, /backend, and /extension with Zod validation,
                Prisma ORM, Anthropic Claude structured output, and Chrome Manifest V3.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
              <div className="space-y-2 rounded-xl border border-slate-200 bg-white p-5">
                <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                  <FolderTree className="h-4 w-4" />
                  <span>/shared</span>
                </div>
                <p className="text-xs leading-relaxed text-slate-600">
                  Shared TypeScript unions, DTO interfaces, runtime message contracts, tone/length
                  constants, and character validation limits consumed by both extension and backend.
                </p>
              </div>

              <div className="space-y-2 rounded-xl border border-slate-200 bg-white p-5">
                <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                  <FileCode2 className="h-4 w-4" />
                  <span>/backend</span>
                </div>
                <p className="text-xs leading-relaxed text-slate-600">
                  Express REST API with Helmet, strict extension CORS, express-rate-limit, Google
                  OAuth verification, JWT auth, Prisma PostgreSQL schema, and Claude SDK integration.
                </p>
              </div>

              <div className="space-y-2 rounded-xl border border-slate-200 bg-white p-5">
                <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                  <ShieldCheck className="h-4 w-4" />
                  <span>/extension</span>
                </div>
                <p className="text-xs leading-relaxed text-slate-600">
                  Vite + @crxjs/vite-plugin MV3 bundle with Gmail DOM extractor, Generate Reply
                  injector, background OAuth service worker, Side Panel, Popup, and Options page.
                </p>
              </div>
            </div>

            <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
              <div className="border-b border-slate-200 px-5 py-3.5">
                <h2 className="text-sm font-semibold text-slate-900">Backend REST Endpoints</h2>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                    <tr>
                      <th className="px-5 py-3 font-medium">Method</th>
                      <th className="px-5 py-3 font-medium">Endpoint</th>
                      <th className="px-5 py-3 font-medium">Auth</th>
                      <th className="px-5 py-3 font-medium">Behavior</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {BACKEND_ROUTES.map((route) => (
                      <tr key={route.path} className="hover:bg-slate-50">
                        <td className="px-5 py-3 font-mono font-medium text-slate-900 whitespace-nowrap">
                          {route.method}
                        </td>
                        <td className="px-5 py-3 font-mono text-slate-700 whitespace-nowrap">
                          {route.path}
                        </td>
                        <td className="px-5 py-3 text-slate-600 whitespace-nowrap">{route.auth}</td>
                        <td className="px-5 py-3 text-slate-600">{route.purpose}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {activeView === 'setup' && (
          <div className="max-w-3xl space-y-6">
            <div className="space-y-1.5 border-b border-slate-200 pb-5">
              <h1 className="text-2xl font-bold tracking-tight text-slate-900">
                Local Setup & Chrome Extension Loading
              </h1>
              <p className="text-sm text-slate-600">
                Follow these steps after configuring your PostgreSQL database, Anthropic API key,
                and Google OAuth client ID.
              </p>
            </div>

            <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-6">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                <Terminal className="h-4 w-4" />
                <span>1. Configure & Start Backend</span>
              </div>
              <pre className="overflow-x-auto rounded-lg bg-slate-900 p-4 font-mono text-xs leading-relaxed text-slate-100">
{`cd backend
cp .env.example .env
# Fill in DATABASE_URL, ANTHROPIC_API_KEY, JWT_SECRET, GOOGLE_CLIENT_ID
npm install
npm run prisma:generate
npm run prisma:migrate
npm test
npm run dev`}
              </pre>
            </div>

            <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-6">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                <Terminal className="h-4 w-4" />
                <span>2. Build & Load Chrome Extension</span>
              </div>
              <pre className="overflow-x-auto rounded-lg bg-slate-900 p-4 font-mono text-xs leading-relaxed text-slate-100">
{`cd extension
npm install
npm run build
# 1. Open chrome://extensions and enable Developer mode
# 2. Click "Load unpacked" -> select extension/dist
# 3. Copy the Extension ID into Google Cloud Console OAuth & backend/.env
# 4. Update extension/manifest.json oauth2.client_id, rebuild, and reload`}
              </pre>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
