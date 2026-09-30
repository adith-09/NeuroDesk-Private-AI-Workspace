import type { Metadata } from "next";
import "./globals.css";
import AppShell from "@/components/AppShell";

export const metadata: Metadata = {
  title: "NeuroDesk | On-Device Context-Aware AI Workspace for Snapdragon HP PCs",
  description: "An On-Device Context-Aware AI Workspace for Snapdragon-Powered HP PCs with 45 TOPS Hexagon NPU acceleration and 100% privacy.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark h-full">
      <body className="h-full bg-[#06080e] text-slate-100 antialiased overflow-hidden">
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
