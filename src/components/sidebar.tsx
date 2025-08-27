
'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { Home, Package, Users, Settings, FileSpreadsheet, Shield, GitFork, HelpCircle, Landmark, PanelLeftClose, PanelRightClose, BarChart3, MessageCircleQuestion, Lightbulb, ShoppingCart, Truck, Calendar } from 'lucide-react';
import type { User } from 'lucia';
import { AppLogo } from './app-logo';
import { NavLink } from './nav-link';
import { Button } from './ui/button';
import { Tooltip, TooltipProvider, TooltipTrigger, TooltipContent } from './ui/tooltip';
import { useIsMobile } from '@/hooks/use-mobile';
import { cn } from '@/lib/utils';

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
];

const bottomNavItems = [
    { href: '/settings', label: 'Settings', icon: Settings },
];

interface SidebarProps {
    user: User | null;
}

export function Sidebar({ user }: SidebarProps) {
    const isMobile = useIsMobile();
    // Default to collapsed on mobile, expanded on desktop
    const [isCollapsed, setIsCollapsed] = useState(isMobile);

    // Effect to update collapsed state when mobile status changes
    useEffect(() => {
        setIsCollapsed(isMobile);
    }, [isMobile]);

    // Effect to set the CSS variable for layout width
    useEffect(() => {
        if (typeof window !== 'undefined') {
            document.documentElement.style.setProperty('--sidebar-width', isCollapsed ? '56px' : '280px');
        }
    }, [isCollapsed]);


    const handleToggle = () => {
        setIsCollapsed(!isCollapsed);
    }
    
    return (
        <aside className="hidden md:flex flex-col border-r bg-card text-card-foreground transition-all duration-300 ease-in-out">
            <div className={cn("flex h-14 items-center border-b px-4 lg:h-[60px] lg:px-4", isCollapsed ? "justify-center" : "justify-between")}>
                <Link href="/dashboard" className="flex items-center gap-2 font-semibold">
                    <AppLogo isCollapsed={isCollapsed} />
                </Link>
                <TooltipProvider>
                    <Tooltip delayDuration={0}>
                        <TooltipTrigger asChild>
                            <Button
                                onClick={handleToggle}
                                variant="ghost"
                                size="icon"
                                className="h-8 w-8"
                            >
                                {isCollapsed ? <PanelRightClose className="h-5 w-5" /> : <PanelLeftClose className="h-5 w-5" />}
                                <span className="sr-only">{isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}</span>
                            </Button>
                        </TooltipTrigger>
                        <TooltipContent side="right">
                            {isCollapsed ? 'Expand' : 'Collapse'}
                        </TooltipContent>
                    </Tooltip>
                </TooltipProvider>
            </div>
            <div className="flex-1 overflow-y-auto py-4">
                <nav className={cn("grid items-start gap-1", isCollapsed ? "justify-center" : "px-2 lg:px-4")}>
                    {navItems.map((item) => (
                        <NavLink key={item.label} href={item.href} isCollapsed={isCollapsed} label={item.label}>
                            <item.icon className="h-5 w-5" />
                        </NavLink>
                    ))}
                    {user?.role === 'admin' && (
                       <NavLink href="/admin" isCollapsed={isCollapsed} label="Admin">
                         <Shield className="h-5 w-5" />
                       </NavLink>
                    )}
                </nav>
            </div>
            <div className="mt-auto border-t p-2">
              <nav className={cn("grid items-start gap-1", isCollapsed ? "justify-center" : "")}>
                {bottomNavItems.map((item) => (
                    <NavLink key={item.label} href={item.href} isCollapsed={isCollapsed} label={item.label}>
                        <item.icon className="h-5 w-5" />
                    </NavLink>
                ))}
              </nav>
            </div>
        </aside>
    );
}
