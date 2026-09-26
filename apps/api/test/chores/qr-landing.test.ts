import { describe, expect, it } from 'vitest';
import { renderQrLanding, renderQrNotFound } from '../../src/chores/infra/qr-landing.js';

const TOKEN = 'qrtoken000000000001';
const WEB_APP_URL = 'https://app.homy.example.com';

/**
 * The page a sticker produces on a self-host that hosts no web build, pinned
 * byte for byte. `WEB_APP_URL` is optional, and an install that never sets it
 * has to keep exactly the landing page it already had.
 */
const APP_ONLY_LANDING = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Open Homy to log this chore · Homy</title>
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
  .leaf { font-size: 2rem; }
</style>
</head>
<body>
<main>
  <div class="leaf" aria-hidden="true">🌿</div>
  <h1>Open Homy to log this chore</h1>
  <p class="caption">one tap, and the house knows</p>
  <p>Tap below if Homy did not open by itself.</p>
  <a class="button" href="homy://q/${TOKEN}">Open Homy</a>
  <script>location.replace("homy://q/${TOKEN}");</script>
</main>
</body>
</html>
`;

/**
 * The destinations the inline script hands to `location.replace`, read the way
 * a browser reads them: every string literal in it is decoded, so a url that
 * arrived escaped still has to come back out whole.
 */
function scriptDestinations(html: string): string[] {
  const script = /<script>([\s\S]*?)<\/script>/.exec(html)?.[1] ?? '';
  return [...script.matchAll(/"((?:[^"\\]|\\.)*)"/g)].map(
    (match) => JSON.parse(`"${match[1]}"`) as string,
  );
}

describe('renderQrLanding without a hosted web build', () => {
  it('renders the page it always rendered, byte for byte', () => {
    expect(renderQrLanding(TOKEN)).toBe(APP_ONLY_LANDING);
  });

  it('renders the same page when the web url is explicitly absent', () => {
    expect(renderQrLanding(TOKEN, null)).toBe(APP_ONLY_LANDING);
  });

  it('jumps straight into the app', () => {
    expect(scriptDestinations(renderQrLanding(TOKEN))).toEqual([`homy://q/${TOKEN}`]);
  });
});

describe('renderQrLanding with a hosted web build', () => {
  const html = renderQrLanding(TOKEN, WEB_APP_URL);

  it('shows both roads as buttons', () => {
    expect(html).toContain(`<a class="button" href="homy://q/${TOKEN}">Open Homy</a>`);
    expect(html).toContain(`href="${WEB_APP_URL}/q/${TOKEN}">Continue in the browser</a>`);
  });

  it('sends Android into the app and every other device to the web build', () => {
    expect(html).toContain('/Android/i.test(navigator.userAgent)');
    expect(scriptDestinations(html)).toEqual([`homy://q/${TOKEN}`, `${WEB_APP_URL}/q/${TOKEN}`]);
  });

  it('keeps the path the web build is served under, not just its origin', () => {
    const undercut = renderQrLanding(TOKEN, 'https://homy.example.com/app');

    expect(scriptDestinations(undercut)[1]).toBe(`https://homy.example.com/app/q/${TOKEN}`);
  });

  it('still says nothing a stranger could not already see on the sticker', () => {
    expect(html).toContain('Open Homy to log this chore');
    expect(html).not.toContain('household');
  });
});

describe('renderQrLanding and hostile input', () => {
  it('refuses a token that is not a token, with or without a web build', () => {
    const hostile = '"><script>alert(1)</script>';

    expect(() => renderQrLanding(hostile)).toThrow(RangeError);
    expect(() => renderQrLanding(hostile, WEB_APP_URL)).toThrow(RangeError);
  });

  it('escapes a web url carrying html and script punctuation', () => {
    const hostile = 'https://app.homy.example.com/"><script>alert(1)</script>';

    const html = renderQrLanding(TOKEN, hostile);

    // One script tag: the only one the page writes itself.
    expect(html.match(/<script/g)).toHaveLength(1);
    expect(html).not.toContain('<script>alert(1)');
    expect(html).toContain('&quot;&gt;&lt;script&gt;alert(1)&lt;/script&gt;');
    expect(scriptDestinations(html)[1]).toBe(`${hostile}/q/${TOKEN}`);
  });
});

describe('renderQrNotFound', () => {
  it('says the sticker is not ours without a word about anything else', () => {
    const html = renderQrNotFound();

    expect(html).toContain('This sticker is not ours');
    expect(html).not.toContain('<script');
  });
});
