
import Link from 'next/link';
import { Home, Menu, Package, Users, Settings, FileSpreadsheet, Zap, GitFork, HelpCircle, Landmark, BarChart3, MessageCircleQuestion, Lightbulb, ShoppingCart, Truck, Calendar } from 'lucide-react';

import { Button } from '@/components/ui/button';
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
  SheetTrigger,
} from '@/components/ui/sheet';
import { ThemeToggle } from './theme-toggle';
import { AppLogo } from './app-logo';
import { validateRequest } from '@/lib/auth/validate';
import { UserNav } from './user-nav';
import { QuickActionsMenu } from './quick-actions-menu';

const navItems = [
    { href: '/dashboard', label: 'Dashboard', icon: Home },
    { href: '/leads', label: 'Leads', icon: Lightbulb },
    { href: '/quotations', label: 'Quotes', icon: MessageCircleQuestion },
    { href: '/export-orders', label: 'Orders', icon: Package },
    { href: '/sales-orders', label: 'Sales Orders', icon: ShoppingCart },
    { href: '/clients', label: 'Clients', icon: Users },
    { href: '/export-logistics', label: 'Export Logistics', icon: Truck },
    { href: '/digital-twin', label: 'Digital Twin', icon: GitFork },
    { href: '/payment-letters', label: 'Payment Letters', icon: Landmark },
    { href: '/calendar', label: 'Calendar', icon: Calendar },
    { href: '/reporting', label: 'Reporting', icon: FileSpreadsheet },
    { href: '/performance', label: 'Performance', icon: BarChart3 },
    { href: '/how-it-works', label: 'How It Works', icon: HelpCircle },
    { href: '/settings', label: 'Settings', icon: Settings },
];

export default async function Header() {
  const { user } = await validateRequest();

  return (
    <header className="flex h-14 items-center gap-4 border-b bg-card px-4 lg:h-[60px] lg:px-6">
      <Sheet>
        <SheetTrigger asChild>
          <Button variant="outline" size="icon" className="shrink-0 md:hidden">
            <Menu className="h-5 w-5" />
            <span className="sr-only">Toggle navigation menu</span>
          </Button>
        </SheetTrigger>
        <SheetContent side="left" className="flex flex-col">
          <SheetHeader>
            <SheetTitle className="sr-only">Navigation Menu</SheetTitle>
            <SheetDescription className="sr-only">Main navigation links for the application.</SheetDescription>
          </SheetHeader>
          <nav className="grid gap-2 text-lg font-medium">
            <Link
              href="/dashboard"
              className="flex items-center gap-2 text-lg font-semibold mb-4"
            >
              <AppLogo />
              <span className="sr-only">ExportFlow</span>
            </Link>
            {navItems.map((item) => (
                <Link
                    key={item.href}
                    href={item.href}
                    className="mx-[-0.65rem] flex items-center gap-4 rounded-xl px-3 py-2 text-muted-foreground hover:text-foreground"
                >
                    <item.icon className="h-5 w-5" />
                    {item.label}
                </Link>
            ))}
          </nav>
        </SheetContent>
      </Sheet>
      <div className="w-full flex-1" />
      <div className="flex items-center gap-4">
        <QuickActionsMenu />
        <ThemeToggle />
        {user && <UserNav user={user} />}
      </div>
    </header>
  );
}
