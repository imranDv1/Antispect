import type { Metadata } from "next";
import { Geist, Geist_Mono, Inter } from "next/font/google";
import "./globals.css";
import { cn } from "@/lib/utils";
import { ThemeProvider } from "@/components/theme-provider";

const inter = Inter({ subsets: ["latin"], variable: "--font-sans" });

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const siteUrl = process.env.NEXT_PUBLIC_APP_URL
  ? new URL(process.env.NEXT_PUBLIC_APP_URL)
  : process.env.VERCEL_URL
    ? new URL(`https://${process.env.VERCEL_URL}`)
    : new URL("http://localhost:3000");

export const metadata: Metadata = {
  metadataBase: siteUrl,
  title: {
    default: "Antispect — Random Video Chat",
    template: "%s | Antispect",
  },
  description:
    "Meet new people instantly on Antispect. Random video chat that connects you with strangers around the world.",
  applicationName: "Antispect",
  keywords: [
    "Antispect",
    "random video chat",
    "video chat with strangers",
    "talk to strangers",
    "online video chat",
    "meet new people",
  ],
  icons: {
    icon: [{ url: "/logo.png", type: "image/png" }],
    shortcut: ["/logo.png"],
    apple: [{ url: "/logo.png" }],
  },
  openGraph: {
    type: "website",
    url: "/",
    siteName: "Antispect",
    title: "Antispect — Random Video Chat",
    description:
      "Meet new people instantly on Antispect. Random video chat that connects you with strangers around the world.",
    images: [
      {
        url: "/logo.png",
        width: 1200,
        height: 630,
        alt: "Antispect — Random Video Chat",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Antispect — Random Video Chat",
    description:
      "Meet new people instantly on Antispect. Random video chat that connects you with strangers around the world.",
    images: ["/logo.png"],
  },
  alternates: {
    canonical: "/",
  },
  robots: {
    index: true,
    follow: true,
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={cn(
        "h-full",
        "antialiased",
        geistSans.variable,
        geistMono.variable,
        "font-sans",
        inter.variable,
      )}
      suppressHydrationWarning
    >
      <body className="min-h-full flex flex-col">
        <ThemeProvider
          attribute="class"
          defaultTheme="system"
          enableSystem
          disableTransitionOnChange
        >
          {children}
        </ThemeProvider>
      </body>
    </html>
  );
}
