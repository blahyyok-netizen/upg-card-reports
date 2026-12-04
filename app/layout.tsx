import type { ReactNode } from 'react';
import './globals.css';

export const metadata = { title: 'UPG Admin — звіти' };
export const viewport = { width: 'device-width', initialScale: 1 };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="uk">
      <body>{children}</body>
    </html>
  );
}
