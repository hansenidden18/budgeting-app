import type { Metadata, Viewport } from "next"
import { Geist, Geist_Mono } from "next/font/google"
import { ThemeProvider } from "next-themes"
import { Navbar } from "@/components/layout/Navbar"
import { QuickExpense } from "@/components/layout/QuickExpense"
import { Toaster } from "@/components/ui/sonner"
import { ServiceWorkerRegister } from "@/components/pwa/ServiceWorkerRegister"
import "./globals.css"

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] })
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] })

export const metadata: Metadata = {
  applicationName: "Budget Tracker",
  title: "Budget Tracker",
  description: "Personal budgeting and investment tracker",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "Budget",
  },
}

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f7f6f1" },
    { media: "(prefers-color-scheme: dark)", color: "#141d1b" },
  ],
}

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className={`${geistSans.variable} ${geistMono.variable} antialiased`}>
        <ThemeProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange>
          <a href="#main-content" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded-xl focus:bg-card focus:px-4 focus:py-2.5 focus:shadow-lg">
            Skip to content
          </a>
          <Navbar />
          <div className="lg:ml-60">
            <main id="main-content" tabIndex={-1} className="mx-auto min-h-dvh max-w-[1440px] px-4 py-6 pb-28 focus:outline-none sm:px-7 lg:px-10 lg:py-10">
              {children}
            </main>
          </div>
          <QuickExpense />
          <Toaster richColors position="top-right" />
          <ServiceWorkerRegister />
        </ThemeProvider>
      </body>
    </html>
  )
}
