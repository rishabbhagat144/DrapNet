import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "DrapeNet MVP",
  description: "Real-time camera try-on with inventory switching"
};

export default function RootLayout({
  children
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>{children}</body>
    </html>
  );
}
