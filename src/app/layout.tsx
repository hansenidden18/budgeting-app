import type { Metadata, Viewport } from "next"
import { Geist, Geist_Mono } from "next/font/google"
import { ThemeProvider } from "next-themes"
import { Navbar } from "@/components/layout/Navbar"
import { Toaster } from "@/components/ui/sonner"
import { ServiceWorkerRegister } from "@/components/pwa/ServiceWorkerRegister"
import { InstallPrompt } from "@/components/pwa/InstallPrompt"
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
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#0a0a0a" },
  ],
}

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className={`${geistSans.variable} ${geistMono.variable} antialiased`}>
        <ThemeProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange>
          <main className="mx-auto max-w-7xl px-4 py-6 pb-24">
            {children}
          </main>
          <Navbar />
          <div className="fixed bottom-24 right-4 z-50">
            <InstallPrompt />
          </div>
          <Toaster richColors />
          <ServiceWorkerRegister />
        </ThemeProvider>
      </body>
    </html>
  )
}
