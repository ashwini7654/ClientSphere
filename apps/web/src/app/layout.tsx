import type { Metadata } from 'next';
import React from 'react';
import { AppProviders } from '@/components/providers/AppProviders';
import './globals.css';

export const metadata: Metadata = {
  title: 'ClientSphere — Enterprise CRM & Revenue Operations',
  description:
    'Enterprise CRM, Sales Pipeline, Relationship Management & Workflow Automation Platform',
  icons: {
    icon: '/clientsphere-logo.png',
    shortcut: '/clientsphere-logo.png',
    apple: '/clientsphere-logo.png',
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>
        <AppProviders>{children}</AppProviders>
      </body>
    </html>
  );
}
