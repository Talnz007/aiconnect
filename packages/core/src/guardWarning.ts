// The warning a page writes to its console when a guard stops a question or an answer in runConversation. A visitor
// sees the safe answer alone, so without a console warning a site owner cannot tell why an answer was held back, such
// as an unlisted host in allowedLinkHosts or an unlisted address in allowedEmails. For link and email stops the
// warning names the host alone, never the full address, the visitor's question, or the answer's text, so nothing from
// the conversation reaches the log.

import type { AnswerStop, QuestionStop } from './guards/policy.ts';

// NO_PAGE_ORIGIN stands for the page's origin when parsing a scheme-relative address without a page.
const NO_PAGE_ORIGIN = 'https://page.invalid';

export interface StoppedGuard {
  stage: 'question' | 'answer';
  reason: QuestionStop | AnswerStop;
  detail?: string;
}

function withoutRootDot(host: string): string {
  return host.endsWith('.') ? host.slice(0, -1) : host;
}

// linkHost extracts the host alone from a web address a link guard stopped, leaving out userinfo, path, query and
// fragment. Non-HTTP schemes and relative paths give null so nothing else from the href reaches the log.
function linkHost(detail: string | undefined): string | null {
  if (!detail) {
    return null;
  }
  let url: URL;
  try {
    url = new URL(detail);
  } catch {
    try {
      url = new URL(detail, NO_PAGE_ORIGIN);
    } catch {
      return null;
    }
  }
  if ((url.protocol !== 'http:' && url.protocol !== 'https:') || url.origin === NO_PAGE_ORIGIN) {
    return null;
  }
  return withoutRootDot(url.hostname) || null;
}

// emailHost extracts the domain alone from an email address an email guard stopped, leaving out the mailbox name.
function emailHost(detail: string | undefined): string | null {
  if (!detail) {
    return null;
  }
  const at = detail.lastIndexOf('@');
  if (at < 0) {
    return null;
  }
  const raw = detail.slice(at + 1).trim();
  try {
    const url = new URL(`https://${raw}`);
    if (url.host !== url.hostname || url.username !== '' || url.password !== ''
      || url.pathname !== '/' || url.search !== '' || url.hash !== '') {
      return null;
    }
    return withoutRootDot(url.hostname) || null;
  } catch {
    return null;
  }
}

export function guardStopWarning({ stage, reason, detail }: StoppedGuard): string {
  if (stage === 'answer' && reason === 'link') {
    const host = linkHost(detail);
    return host
      ? `AI Connect: a guard held back the answer (link: ${host}). `
        + 'If this host is yours, add it to guards.allowedLinkHosts.'
      : 'AI Connect: a guard held back the answer (link).';
  }
  if (stage === 'answer' && reason === 'email') {
    const host = emailHost(detail);
    return host
      ? `AI Connect: a guard held back the answer (email: ${host}). `
        + 'If this address is yours, add it to guards.allowedEmails.'
      : 'AI Connect: a guard held back the answer (email).';
  }
  return `AI Connect: a guard held back the ${stage} (${reason}).`;
}

export function warnGuardStop(stop: StoppedGuard, warn: (message: string) => void = console.warn): void {
  warn(guardStopWarning(stop));
}
