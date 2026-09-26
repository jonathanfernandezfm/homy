import { buildQrDeepLink, buildQrPayload } from '@homy/domain';

const ESCAPES: Readonly<Record<string, string>> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (character) => ESCAPES[character] ?? character);
}

/** Safe inside a `<script>` string literal as well as inside an attribute. */
function escapeJs(value: string): string {
  return value.replace(/[^A-Za-z0-9_-]/g, (character) => {
    const code = character.codePointAt(0) ?? 0;
    return `\\u${code.toString(16).padStart(4, '0')}`;
  });
}

/**
 * Only appended when there is a second road to offer, so a page with a single
 * button stays byte for byte the page it has always been.
 */
const CHOICES_STYLE = `
  .choices { display: grid; gap: .75rem; }
  a.button.secondary {
    background: none; color: #3F5426; box-shadow: inset 0 0 0 2px #3F5426;
  }`;

function page(title: string, caption: string, body: string, extraStyle = ''): string {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(title)} · Homy</title>
<style>
  :root { color-scheme: light; }
  body {
    margin: 0; min-height: 100vh; display: grid; place-items: center;
    background: #F7F1DF; color: #3F5426; padding: 24px;
    font-family: "Nunito", "Segoe UI", system-ui, sans-serif;
  }
  main { max-width: 22rem; text-align: center; }
  h1 {
    font-family: "Playfair Display", Georgia, "Times New Roman", serif;
    font-size: 2rem; font-weight: 700; margin: 0 0 .25rem;
  }
  .caption { font-style: italic; color: #5C6754; margin: 0 0 1.5rem; }
  p { color: #5C6754; line-height: 1.5; margin: 0 0 1.5rem; }
  a.button {
    display: inline-block; padding: .875rem 1.75rem; border-radius: 28px;
    background: #3F5426; color: #F7F1DF; text-decoration: none; font-weight: 700;
  }
  .leaf { font-size: 2rem; }${extraStyle}
</style>
</head>
<body>
<main>
  <div class="leaf" aria-hidden="true">🌿</div>
  <h1>${escapeHtml(title)}</h1>
  <p class="caption">${escapeHtml(caption)}</p>
  ${body}
</main>
</body>
</html>
`;
}

/**
 * What a stranger's camera lands on. It hops straight into the app and, failing
 * that, says something kind — and tells them nothing at all about the chore, the
 * household or its members, because nobody has signed in yet.
 *
 * `webAppUrl` is where the web build is hosted, when it is hosted at all. With
 * it the same sticker also works on a phone that has no native app: `homy://`
 * can only be installed on Android, so every other device is sent to the web
 * build instead, and both roads stay on the page as buttons in case neither
 * redirect lands.
 */
export function renderQrLanding(token: string, webAppUrl: string | null = null): string {
  const deepLink = buildQrDeepLink(token);
  const title = 'Open Homy to log this chore';
  const caption = 'one tap, and the house knows';
  const intro = '<p>Tap below if Homy did not open by itself.</p>';

  if (webAppUrl === null) {
    return page(
      title,
      caption,
      `${intro}
  <a class="button" href="${escapeHtml(deepLink)}">Open Homy</a>
  <script>location.replace("homy://q/${escapeJs(token)}");</script>`,
    );
  }

  // The same `{base}/q/{token}` shape a sticker carries, pointed at the web
  // build instead of at this API.
  const webLink = buildQrPayload(webAppUrl, token);
  return page(
    title,
    caption,
    `${intro}
  <div class="choices">
    <a class="button" href="${escapeHtml(deepLink)}">Open Homy</a>
    <a class="button secondary" href="${escapeHtml(webLink)}">Continue in the browser</a>
  </div>
  <script>location.replace(/Android/i.test(navigator.userAgent) ? "homy://q/${escapeJs(token)}" : "${escapeJs(webLink)}");</script>`,
    CHOICES_STYLE,
  );
}

export function renderQrNotFound(): string {
  return page(
    'This sticker is not ours',
    'nothing to log here',
    `<p>The code did not look like a Homy sticker. Check the label and try again.</p>`,
  );
}
