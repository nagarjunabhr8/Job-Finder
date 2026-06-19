import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Job Finder Agent',
  description: 'AI-powered job matching for QA & Automation professionals',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
