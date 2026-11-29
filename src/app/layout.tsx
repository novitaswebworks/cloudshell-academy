import type { Metadata } from "next";
import { Geist_Mono } from "next/font/google";
import "./globals.css";
import { AuthProvider } from "@/components/AuthProvider";
import { SiteHeader } from "@/components/SiteHeader";
import { cn } from "@/lib/utils";

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: {
    default: "CloudShell Academy | Learn Python, SQL, Linux and DevOps by doing",
    template: "%s | CloudShell Academy"
  },
  description: "Learn Python, SQL, Linux and DevOps by doing it in a real terminal in your browser. Every lesson runs in your own Linux container, every step is checked, and an AI tutor helps when you are stuck.",
  keywords: ["Learn Python", "Learn SQL", "Linux", "DevOps", "Docker", "Git", "AWS", "Terraform", "Interactive Learning", "Browser Terminal", "CloudShell"],
  authors: [{ name: "CloudShell Academy Team" }],
  creator: "CloudShell Academy",
  metadataBase: new URL("https://cs-academy.duckdns.org"),
  openGraph: {
    title: "CloudShell Academy | Learn Python, SQL, Linux and DevOps by doing",
    description: "Learn Python, SQL, Linux and DevOps by doing it in a real terminal in your browser. Every lesson runs in your own Linux container, every step is checked, and an AI tutor helps when you are stuck.",
    url: "https://cs-academy.duckdns.org",
    siteName: "CloudShell Academy",
    locale: "en_US",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "CloudShell Academy | Learn Python, SQL, Linux and DevOps by doing",
    description: "Learn Python, SQL, Linux and DevOps by doing it in a real terminal in your browser. Every lesson runs in your own Linux container, every step is checked, and an AI tutor helps when you are stuck.",
  },
  robots: {
    index: true,
    follow: true,
  }
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      // Always the dark charcoal theme, matching the homepage
      className={cn("dark h-full", "antialiased", geistMono.variable, "font-sans")}
    >
      <body className="min-h-full flex flex-col bg-neutral-50 dark:bg-neutral-950 transition-colors duration-300">
        {/* Switzer (text) and Panchang (display), the homepage's faces; React dedupes the homepage's identical link */}
        <link rel="preconnect" href="https://cdn.fontshare.com" crossOrigin="" />
        <link rel="stylesheet" href="https://api.fontshare.com/v2/css?f[]=panchang@700&f[]=switzer@400,500&display=swap" precedence="default" />
        <AuthProvider>
          <SiteHeader />
          <main className="flex-1 flex flex-col">{children}</main>
        </AuthProvider>
      </body>
    </html>
  );
}
