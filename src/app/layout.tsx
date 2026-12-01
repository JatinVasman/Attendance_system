import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import { ToastProvider } from "@/components/ui/Toast";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });
const appName = process.env.NEXT_PUBLIC_APP_NAME || "Office Attendance";

export const metadata: Metadata = {
  title: { default: appName, template: `%s · ${appName}` },
  description: "Attendance, work remarks and leave for your office",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f5f6f8" },
    { media: "(prefers-color-scheme: dark)", color: "#0e1117" },
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={inter.variable}>
      <body className="min-h-dvh font-sans text-sm antialiased">
        <ToastProvider>{children}</ToastProvider>
      </body>
    </html>
  );
}
