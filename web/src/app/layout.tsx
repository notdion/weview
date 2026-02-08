import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "PeerReview - Real-time Code Review for Localhost",
  description: "Review tool for developers working in a localhost environment",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="antialiased min-h-screen">
        {children}
      </body>
    </html>
  );
}
