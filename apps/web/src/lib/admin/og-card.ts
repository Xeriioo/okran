/**
 * Pure logic for the preview card editor: how placeholders are filled and which
 * values a card gets in each state.
 *
 * This mirrors the server and must change with it:
 *   - `fill` / `escapeHtml` ↔ `fill` in `apps/server/src/og/layout.rs`, `escape` in `og/mod.rs`
 *   - `sampleValues` ↔ `placeholder_values` in `og/mod.rs`
 *   - `WORDS` ↔ `apps/server/src/api/preview/words.rs`
 *
 * The rules (which elements and attributes are allowed) are not mirrored. They
 * are checked by asking the server through `POST /admin/settings/preview`, so
 * the answer is the one a save would get.
 */

/** The card's four states, matching the server's `Card`. */
export const CARD_STATES = ["open", "locked", "sealed", "gone"] as const;
export type CardState = (typeof CARD_STATES)[number];

/** Values of `site.language`. Card text uses the site's language, not the viewer's. */
export type SiteLanguage = "en" | "zh-TW" | "zh-CN" | "ja";

export const PLACEHOLDERS = [
  "title",
  "label",
  "size",
  "code",
  "expires",
  "footer",
  "language",
] as const;

/** `og::layout::MAX_BYTES`。 */
export const LAYOUT_MAX_BYTES = 8 * 1024;

export const CARD_WIDTH = 1200;
export const CARD_HEIGHT = 630;

export const SAMPLE_CODE = "K3P9XQ2M";
export const SAMPLE_TITLE = "Q3-2026-finance-and-operations-review.pdf";
const SAMPLE_SIZE = "24.8 MiB";
const SAMPLE_DAYS_LEFT = 3;
const SAMPLE_RETRIEVALS_LEFT = 5;

interface Words {
  sharedFile: string;
  lockedTitle: string;
  sealedTitle: string;
  goneTitle: string;
  labelFile: string;
  labelLocked: string;
  labelSealed: string;
  labelGone: string;
  lockedFooter: string;
  goneFooter: string;
  expiresInDays: (days: number) => string;
  left: (count: number) => string;
}

const WORDS: Record<SiteLanguage, Words> = {
  en: {
    expiresInDays: (days) => `expires in ${days} days`,
    goneFooter: "It expired, or it has already been collected",
    goneTitle: "Share unavailable",
    labelFile: "SHARED FILE",
    labelGone: "NO LONGER AVAILABLE",
    labelLocked: "PASSWORD PROTECTED",
    labelSealed: "END-TO-END ENCRYPTED",
    left: (count) =>
      count === 1 ? "one retrieval left" : `${count} retrievals left`,
    lockedFooter: "Enter the password to see what this is",
    lockedTitle: "Password-protected share",
    sealedTitle: "End-to-end encrypted share",
    sharedFile: "Shared file",
  },
  ja: {
    expiresInDays: (days) => `${days} 日後に期限切れ`,
    goneFooter: "有効期限が切れたか、取得可能な回数に達しました",
    goneTitle: "この共有は失効しました",
    labelFile: "共有ファイル",
    labelGone: "失効済み",
    labelLocked: "パスワード保護",
    labelSealed: "エンドツーエンド暗号化",
    left: (count) => `残り ${count} 回取得可能`,
    lockedFooter: "パスワードを入力すると内容を確認できます",
    lockedTitle: "パスワードで保護された共有",
    sealedTitle: "エンドツーエンド暗号化された共有",
    sharedFile: "共有ファイル",
  },
  "zh-CN": {
    expiresInDays: (days) => `${days} 天后到期`,
    goneFooter: "已过期，或已达到可提取的次数上限",
    goneTitle: "此分享已失效",
    labelFile: "分享的文件",
    labelGone: "已失效",
    labelLocked: "受密码保护",
    labelSealed: "端到端加密",
    left: (count) => `剩余 ${count} 次提取`,
    lockedFooter: "输入密码即可查看内容",
    lockedTitle: "受密码保护的分享",
    sealedTitle: "端到端加密的分享",
    sharedFile: "分享的文件",
  },
  "zh-TW": {
    expiresInDays: (days) => `${days} 天後到期`,
    goneFooter: "已過期，或已達到可提取的次數上限",
    goneTitle: "此分享已失效",
    labelFile: "分享的檔案",
    labelGone: "已失效",
    labelLocked: "受密碼保護",
    labelSealed: "端對端加密",
    left: (count) => `剩餘 ${count} 次提取`,
    lockedFooter: "輸入密碼即可查看內容",
    lockedTitle: "受密碼保護的分享",
    sealedTitle: "端對端加密的分享",
    sharedFile: "分享的檔案",
  },
};

export function asSiteLanguage(value: unknown): SiteLanguage {
  return value === "zh-TW" || value === "zh-CN" || value === "ja"
    ? value
    : "en";
}

/**
 * The values a share in the given state fills in.
 *
 * The sample is a titled file expiring in three days with five downloads left.
 * A locked share has no `size` or `expires`: the values do not exist, not that
 * the layout hides them, as on the server.
 */
export function sampleValues(
  state: CardState,
  language: SiteLanguage,
  title: string
): Partial<Record<(typeof PLACEHOLDERS)[number], string>> {
  const said = WORDS[language];
  const named = title.trim();
  const expires = said.expiresInDays(SAMPLE_DAYS_LEFT);
  const footer = `${expires} · ${said.left(SAMPLE_RETRIEVALS_LEFT)}`;

  switch (state) {
    case "open": {
      return {
        code: SAMPLE_CODE,
        expires,
        footer,
        label: said.labelFile,
        size: SAMPLE_SIZE,
        title: named || said.sharedFile,
      };
    }
    // An end-to-end encrypted share's title is our own sentence; the uploader's
    // title never appears.
    case "sealed": {
      return {
        code: SAMPLE_CODE,
        footer,
        label: said.labelSealed,
        size: SAMPLE_SIZE,
        title: said.sealedTitle,
      };
    }
    case "locked": {
      return {
        code: SAMPLE_CODE,
        footer: said.lockedFooter,
        label: said.labelLocked,
        title: named || said.lockedTitle,
      };
    }
    case "gone": {
      return {
        code: SAMPLE_CODE,
        footer: said.goneFooter,
        label: said.labelGone,
        title: said.goneTitle,
      };
    }
    default: {
      throw new Error(`unknown card state: ${state satisfies never}`);
    }
  }
}

export function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

/**
 * Fills values into the layout. Placeholders without a value become empty
 * strings; an unclosed `{{` is left as is.
 */
export function fill(
  html: string,
  values: Partial<Record<string, string>>
): string {
  let out = "";
  let rest = html;
  for (;;) {
    const open = rest.indexOf("{{");
    if (open === -1) {
      break;
    }
    out += rest.slice(0, open);
    const after = rest.slice(open + 2);
    const close = after.indexOf("}}");
    if (close === -1) {
      out += "{{";
      rest = after;
      continue;
    }
    const value = values[after.slice(0, close).trim()];
    if (value !== undefined) {
      out += escapeHtml(value);
    }
    rest = after.slice(close + 2);
  }
  return out + rest;
}

/** The server measures UTF-8 bytes, not characters: one CJK character counts as three. */
export function layoutBytes(html: string): number {
  return new TextEncoder().encode(html).length;
}

/**
 * The layout "start from template" inserts.
 *
 * The built-in card (`og/card.rs`) with only what placeholders can do: they
 * cannot pick an icon for the kind of file or a size for the length of the
 * title, so there is no tile and the title is set to fit a long one.
 */
export const STARTER_LAYOUT = `<div style="width:1200px;height:630px;display:flex;padding:36px;background:#111111;color:#e5e5e5;font-family:Geist">
  <div style="flex-grow:1;width:100%;display:flex;flex-direction:column;background:#181818;border:2px solid #1f1f1f;border-radius:44px">
    <div style="flex-grow:1;margin:-2px;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:0 64px;background:#1f1f1f;border:2px solid #252525;border-radius:44px">
      <div style="width:100%;font-size:62px;line-height:1.2;letter-spacing:-0.02em;text-align:center;overflow-wrap:anywhere;line-clamp:3;overflow:hidden;text-overflow:ellipsis">{{title}}</div>
      <div style="margin-top:12px;font-size:38px;color:#959595">{{size}}</div>
    </div>
    <div style="height:104px;display:flex;align-items:center;justify-content:space-between;gap:32px;padding:0 44px">
      <div style="flex-shrink:0;font-family:Geist Mono;font-size:38px">{{code}}</div>
      <div style="font-size:32px;color:#959595;text-align:right">{{footer}}</div>
    </div>
  </div>
</div>
`;
