import type { Metadata } from 'next';
import { Inter } from 'next/font/google';
import Script from 'next/script';
import './globals.css';

const inter = Inter({ subsets: ['latin', 'cyrillic'], weight: ['400', '500', '600', '700', '800'] });

export const metadata: Metadata = {
  title: 'РАБОЧИЙ ЦЕНТР ОТДЕЛОВ ПРОДАЖ | ЦЕНТР ЮГ СЕВЕР — НССД',
  description: 'Серверный дашборд управления отделами продаж НССД (ЦЕНТР • ЮГ • СЕВЕР)',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ru">
      <body className={inter.className}>
        <Script src="https://telegram.org/js/telegram-web-app.js" strategy="beforeInteractive" />
        {children}
      </body>
    </html>
  );
}
