"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import {
  LayoutDashboard,
  CreditCard,
  DatabaseBackup,
  FolderOpen,
  MoreHorizontal,
  TrendingUp,
  Repeat,
  Wallet,
  Target,
  Sun,
  Moon,
  Plus,
  ArrowUpRight,
} from "lucide-react"
import { useTheme } from "next-themes"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { InstallPrompt } from "@/components/pwa/InstallPrompt"

const navLinks = [
  { href: "/dashboard", label: "Overview", icon: LayoutDashboard },
  { href: "/expenses", label: "Expenses", icon: CreditCard },
  { href: "/net-worth", label: "Net Worth", icon: Wallet },
  { href: "/savings-goals", label: "Goals", icon: Target },
]

const moreLinks = [
  { href: "/subscriptions", label: "Subscriptions", icon: Repeat },
  { href: "/investments", label: "Investments", icon: TrendingUp },
  { href: "/categories", label: "Categories", icon: FolderOpen },
  { href: "/backups", label: "Backups", icon: DatabaseBackup },
]

export function Navbar() {
  const pathname = usePathname()
  const { resolvedTheme, setTheme } = useTheme()
  const active = (href: string) => pathname === href || pathname.startsWith(href + "/")
  const quickAdd = () => window.dispatchEvent(new Event("budget:quick-add"))
  const toggleTheme = () => setTheme(resolvedTheme === "dark" ? "light" : "dark")
  const mobileLinks = [navLinks[0], navLinks[1], navLinks[3]]
  const overflowLinks = [navLinks[2], ...moreLinks]

  function renderDesktopLink({ href, label, icon: Icon }: (typeof navLinks)[number]) {
    const isActive = active(href)
    return (
      <Link
        key={href}
        href={href}
        prefetch={false}
        aria-current={isActive ? "page" : undefined}
        className={`flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm transition-colors ${
          isActive
            ? "bg-accent font-medium text-primary"
            : "text-muted-foreground hover:bg-muted hover:text-foreground"
        }`}
      >
        <Icon className="size-[18px]" />
        {label}
        {isActive && <span className="ml-auto size-1.5 rounded-full bg-primary" />}
      </Link>
    )
  }

  return (
    <>
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-60 flex-col border-r bg-sidebar/95 px-4 py-7 backdrop-blur-md lg:flex">
        <Link href="/dashboard" prefetch={false} className="mb-8 flex items-center gap-3 px-2">
          <span className="flex size-10 items-center justify-center rounded-xl bg-primary text-primary-foreground">
            <Wallet className="size-5" />
          </span>
          <span>
            <span className="block text-base font-semibold tracking-tight">Budget Tracker</span>
            <span className="text-xs text-muted-foreground">Your money, in view.</span>
          </span>
        </Link>

        <p className="eyebrow mb-2.5 px-3 text-muted-foreground">Workspace</p>
        <nav aria-label="Main navigation" className="space-y-1">
          {navLinks.map(renderDesktopLink)}
        </nav>

        <p className="eyebrow mb-2.5 mt-7 px-3 text-muted-foreground">Manage</p>
        <nav aria-label="Management navigation" className="space-y-1">
          {moreLinks.map(renderDesktopLink)}
        </nav>

        <div className="mt-auto space-y-2 pt-6">
          <Button onClick={quickAdd} className="mb-2 h-11 w-full justify-start rounded-xl">
            <Plus className="size-4" />
            Add expense
            <kbd className="ml-auto rounded border border-primary-foreground/25 px-1.5 text-[10px] font-medium">
              N
            </kbd>
          </Button>
          <InstallPrompt variant="sidebar" />
          <button
            type="button"
            onClick={toggleTheme}
            className="flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-sm text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          >
            <Sun className="hidden size-[18px] dark:block" aria-hidden="true" />
            <Moon className="block size-[18px] dark:hidden" aria-hidden="true" />
            <span className="hidden dark:inline">Light appearance</span>
            <span className="inline dark:hidden">Dark appearance</span>
          </button>
        </div>
      </aside>

      <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b bg-card/85 px-4 backdrop-blur-md sm:px-7 lg:hidden">
        <Link href="/dashboard" className="flex items-center gap-2.5 font-semibold tracking-tight">
          <span className="flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
            <Wallet className="size-4" />
          </span>
          Budget Tracker
        </Link>
        <div className="flex items-center gap-1">
          <InstallPrompt variant="icon" />
          <Button
            variant="ghost"
            size="icon"
            className="size-11 rounded-xl"
            onClick={toggleTheme}
            aria-label="Toggle light or dark appearance"
          >
            <Sun className="hidden size-5 dark:block" aria-hidden="true" />
            <Moon className="block size-5 dark:hidden" aria-hidden="true" />
          </Button>
        </div>
      </header>

      <nav
        aria-label="Mobile navigation"
        className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t bg-card/95 px-2 pb-[max(0.375rem,env(safe-area-inset-bottom))] pt-2 backdrop-blur-md lg:hidden"
      >
        {mobileLinks.slice(0, 2).map(({ href, label, icon: Icon }) => (
          <Link
            key={href}
            href={href}
            prefetch={false}
            aria-current={active(href) ? "page" : undefined}
            className={`flex min-h-12 flex-col items-center justify-center gap-1 rounded-xl text-[10px] font-medium transition-colors ${
              active(href) ? "bg-accent text-primary" : "text-muted-foreground"
            }`}
          >
            <Icon className="size-5" />
            {label}
          </Link>
        ))}

        <button
          type="button"
          onClick={quickAdd}
          className="flex min-h-12 flex-col items-center justify-center gap-1 text-[10px] font-medium text-primary"
          aria-label="Add expense"
        >
          <span className="flex h-7 w-12 items-center justify-center rounded-lg bg-primary text-primary-foreground">
            <Plus className="size-5" />
          </span>
          Add
        </button>

        <Link
          href="/savings-goals"
          prefetch={false}
          aria-current={active("/savings-goals") ? "page" : undefined}
          className={`flex min-h-12 flex-col items-center justify-center gap-1 rounded-xl text-[10px] font-medium transition-colors ${
            active("/savings-goals") ? "bg-accent text-primary" : "text-muted-foreground"
          }`}
        >
          <Target className="size-5" />
          Goals
        </Link>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              aria-label="More pages"
              className={`flex min-h-12 flex-col items-center justify-center gap-1 rounded-xl text-[10px] font-medium transition-colors ${
                overflowLinks.some((link) => active(link.href))
                  ? "bg-accent text-primary"
                  : "text-muted-foreground"
              }`}
            >
              <MoreHorizontal className="size-5" />
              More
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" side="top" sideOffset={12} className="w-56 rounded-2xl p-2">
            {overflowLinks.map(({ href, label, icon: Icon }) => (
              <DropdownMenuItem key={href} asChild className="min-h-11 rounded-xl">
                <Link href={href} prefetch={false}>
                  <Icon className="size-4" />
                  {label}
                  <ArrowUpRight className="ml-auto size-3.5 text-muted-foreground" />
                </Link>
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      </nav>
    </>
  )
}
