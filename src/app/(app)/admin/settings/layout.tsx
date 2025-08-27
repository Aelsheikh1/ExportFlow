
"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { Settings, Building, ReceiptText, ListPlus, ChevronLeft, Mail, BarChart3 } from "lucide-react";
import { Button } from "@/components/ui/button";

const subNavItems = [
    { href: "/admin/settings", label: "General", icon: Settings },
    { href: "/admin/settings/company", label: "Company Info", icon: Building },
    { href: "/admin/settings/dropdowns", label: "Dropdowns", icon: ListPlus },
    { href: "/admin/settings/hs-codes", label: "HS Codes", icon: ReceiptText },
    { href: "/admin/settings/email", label: "Email", icon: Mail },
    { href: "/admin/settings/kpis", label: "KPIs", icon: BarChart3 },
];

export default function AdminSettingsLayout({
    children,
}: {
    children: React.ReactNode;
}) {
    const pathname = usePathname();

    return (
        <div className="space-y-6">
             <div>
                <Button variant="ghost" asChild className="-ml-4">
                    <Link href="/admin">
                        <ChevronLeft className="mr-2 h-4 w-4" />
                        Back to Admin Dashboard
                    </Link>
                </Button>
            </div>
            <div>
                <h2 className="text-3xl font-bold tracking-tight font-headline">Application Settings</h2>
                <p className="text-muted-foreground">Manage global application settings and data.</p>
            </div>
            <div className="flex flex-col space-y-8 lg:flex-row lg:space-x-12 lg:space-y-0">
                <aside className="-mx-4 lg:w-1/5">
                    <nav className="flex space-x-2 lg:flex-col lg:space-x-0 lg:space-y-1">
                        {subNavItems.map((item) => (
                            <Link
                                key={item.href}
                                href={item.href}
                                className={cn(
                                    "inline-flex items-center rounded-md text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50 hover:bg-accent hover:text-accent-foreground px-4 py-2",
                                    pathname === item.href
                                        ? "bg-muted font-semibold text-primary"
                                        : "hover:bg-muted/50"
                                )}
                            >
                                <item.icon className="mr-2 h-4 w-4" />
                                {item.label}
                            </Link>
                        ))}
                    </nav>
                </aside>
                <div className="flex-1">{children}</div>
            </div>
        </div>
    );
}
