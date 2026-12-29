import { ScrollViewStyleReset } from 'expo-router/html';
import type { PropsWithChildren } from 'react';

export default function RootHtml({ children }: PropsWithChildren) {
  return (
    <html lang="en">
      <head>
        <meta charSet="utf-8" />
        <meta httpEquiv="X-UA-Compatible" content="IE=edge" />
        <meta
          name="viewport"
          content="width=device-width, initial-scale=1, viewport-fit=cover, interactive-widget=resizes-content, shrink-to-fit=no"
        />
        <title>DinoSpeak</title>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Noto+Sans+Tamil:wght@600;700;800;900&display=swap"
        />
        <ScrollViewStyleReset />
        <style id="dinospeak-mobile-viewport">{`
          html, body {
            height: 100% !important;
            height: 100dvh !important;
            max-height: 100dvh !important;
            min-height: 0 !important;
            width: 100% !important;
            overflow: hidden !important;
            overscroll-behavior-y: contain;
          }
          #root {
            display: flex !important;
            flex: 1 1 0% !important;
            height: 100% !important;
            height: 100dvh !important;
            max-height: 100dvh !important;
            min-height: 0 !important;
            width: 100% !important;
            overflow: hidden !important;
          }
          div[style*="overflow-y: auto"], div[style*="overflow: auto"] {
            -webkit-overflow-scrolling: touch;
          }
        `}</style>
      </head>
      <body>{children}</body>
    </html>
  );
}
