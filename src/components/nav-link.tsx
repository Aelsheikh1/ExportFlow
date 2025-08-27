
'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { cn } from '@/lib/utils';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';

interface NavLinkProps {
    href: string;
    children: React.ReactNode;
    isCollapsed: boolean;
    label: string;
}

export function NavLink({ href, children, isCollapsed, label }: NavLinkProps) {
    const pathname = usePathname();
    const isActive = pathname.startsWith(href) && (href !== '/' || pathname === href);

    if (isCollapsed) {
        return (
            <TooltipProvider>
                <Tooltip delayDuration={0}>
                    <TooltipTrigger asChild>
                        <Link
                            href={href}
                            className={cn(
                                'flex items-center justify-center h-10 w-10 rounded-lg text-muted-foreground transition-all hover:text-primary hover:bg-muted',
                                isActive && 'bg-muted text-primary'
                            )}
                        >
                            {children}
                            <span className="sr-only">{label}</span>
                        </Link>
                    </TooltipTrigger>
                    <TooltipContent side="right" className="flex items-center gap-4">
                        {label}
                    </TooltipContent>
                </Tooltip>
            </TooltipProvider>
        );
    }
    
    return (
        <Link
            href={href}
            className={cn(
                'flex items-center gap-3 rounded-lg px-3 py-2 text-muted-foreground transition-all hover:text-primary',
                isActive && 'bg-muted text-primary font-semibold'
            )}
        >
            {children}
            {label}
        </Link>
    );
}
