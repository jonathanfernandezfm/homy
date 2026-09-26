import { ScrollViewStyleReset, useServerDocumentContext } from 'expo-router/html';
import type { ReactNode } from 'react';
import { colors } from '../src/design/tokens';

/**
 * The HTML document every exported page is wrapped in (`web.output: 'static'`).
 *
 * It exists for one reason: **Add to Home Screen on an iPhone.** Without the
 * tags below, Safari gives you a bookmark — a screenshot for an icon, the
 * address bar still on screen, and the name of whatever the page's `<title>`
 * happened to be. With them it gives you something that looks and launches like
 * an app, which is the only iOS Homy has (`docs/building-mobile.md`).
 *
 * Everything above `{headNodes}` is Expo's own default document, copied from
 * `@expo/cli/static/template/+html.tsx` rather than invented — the `viewport`
 * string, the `X-UA-Compatible` header and `ScrollViewStyleReset` are what
 * react-native-web's layout assumes, and the reset in particular is what stops
 * the body from scrolling behind a `ScrollView`.
 *
 * This file runs in **Node, during the export**, not in the browser: it has no
 * DOM, and it must be deterministic. Anything that differs between the render
 * that produced the file and the render that hydrates it is a hydration
 * mismatch, which on this app takes the whole page down rather than warning.
 * So: no dates, no randomness, no environment lookups — a constant document.
 */
export default function Root({ children }: { children: ReactNode }) {
  const { bodyAttributes, bodyNodes, htmlAttributes, headNodes } = useServerDocumentContext();

  return (
    <html lang="en" {...htmlAttributes}>
      <head>
        <meta charSet="utf-8" />
        <meta httpEquiv="X-UA-Compatible" content="IE=edge" />
        <meta name="viewport" content="width=device-width, initial-scale=1, shrink-to-fit=no" />
        <ScrollViewStyleReset />

        {/*
          The web app manifest: name, icons, `display: standalone` and the two
          colours. Chrome reads all of it; Safari reads the icons and the name
          and takes the rest from the `apple-*` tags below, which is why both
          are here and why they have to agree.

          `colors.paper` is the single source for the theme colour — the app's
          own background, so the browser's chrome and the splash it paints
          before the bundle boots are the same aged paper as the first screen.
          The manifest cannot import it (it is static JSON), so the two are held
          together by `test/web-manifest.test.ts`.
        */}
        <link rel="manifest" href="/manifest.webmanifest" />
        <meta name="theme-color" content={colors.paper} />

        {/*
          `apple-touch-icon` is the only icon Safari uses for the home screen;
          it ignores the manifest's `icons` for that. 180×180 is the size iOS
          asks for, and it is derived from `assets/icon.png` — see
          `docs/assets-needed.md` for the command.
        */}
        <link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png" />

        {/*
          Standalone mode. `apple-mobile-web-app-capable` is the one iOS Safari
          actually reads; `mobile-web-app-capable` is the standardised spelling
          that replaced it, which Chrome prefers and warns about the absence of.
          Both, because neither browser reads the other's.
        */}
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="mobile-web-app-capable" content="yes" />

        {/*
          `default` — a light status bar with dark text, which is what the app
          asks for on native too (`app/_layout.tsx` renders
          `<StatusBar style="dark" />` over `colors.paper`). `black-translucent`
          would let the app paint under the clock and is the nicer look, but it
          needs `viewport-fit=cover` and correct safe-area insets on a real
          iPhone, and nothing here has ever run on one.
        */}
        <meta name="apple-mobile-web-app-status-bar-style" content="default" />

        {/*
          The label under the icon. Without it iOS uses the document title,
          which this app sets per route from JavaScript — so the home-screen
          name would be whichever screen happened to be open when the icon was
          added.
        */}
        <meta name="apple-mobile-web-app-title" content="Homy" />
        <meta name="application-name" content="Homy" />

        {headNodes}
      </head>
      <body {...bodyAttributes}>
        {children}
        {bodyNodes}
      </body>
    </html>
  );
}
