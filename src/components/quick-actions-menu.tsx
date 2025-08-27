

'use client';

import Link from 'next/link';
import { useState } from 'react';
import { Zap, PlusCircle, Edit, ChevronDown, Loader2, FileSignature, FileKey, ShoppingCart, Package, MessageCircleQuestion } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ScrollArea } from '@/components/ui/scroll-area';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  DropdownMenuSub,
  DropdownMenuSubTrigger,
  DropdownMenuSubContent,
  DropdownMenuPortal
} from '@/components/ui/dropdown-menu';
import { getQuotableOrdersAction, getConfirmedOrdersAction, getPaidOrdersAction, getWorkflowReadyOrdersAction, getLeadsAction } from '@/app/actions';
import type { Lead } from '@/lib/types';

interface OngoingOrder {
    id: string;
    orderCode: string;
}

interface GenericFetcherItem {
    id: string;
    name: string;
}

export function QuickActionsMenu() {
    return (
        <DropdownMenu>
            <DropdownMenuTrigger asChild>
                <Button variant="outline" size="sm">
                    <Zap className="h-4 w-4" />
                    <span className="mx-2">Quick Actions</span>
                    <ChevronDown className="h-4 w-4" />
                </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-64">
                <DropdownMenuLabel>Quick Actions</DropdownMenuLabel>
                <DropdownMenuSeparator />
                <QuickActionSubMenuWithIcon
                    fetcher={getLeadsAction}
                    pathSuffix="/quotations/new?leadId="
                    label="Create Quote from Lead"
                    icon={MessageCircleQuestion}
                    isLead={true}
                />
                <DropdownMenuSeparator />
                <DropdownMenuLabel>Order Workflow</DropdownMenuLabel>
                <QuickActionSubMenuWithIcon fetcher={getQuotableOrdersAction} pathSuffix="?tab=quotation" label="Generate Quotation" icon={FileSignature} />
                <QuickActionSubMenuWithIcon fetcher={getConfirmedOrdersAction} pathSuffix="?tab=pi" label="Generate Proforma Invoice" icon={FileKey} />
                <QuickActionSubMenuWithIcon fetcher={getPaidOrdersAction} pathSuffix="?tab=sales-order" label="Create Sales Order" icon={ShoppingCart} />
                <QuickActionSubMenuWithIcon fetcher={getWorkflowReadyOrdersAction} pathSuffix="?tab=workflow" label="Generate Document Bundle" icon={Package} />
            </DropdownMenuContent>
        </DropdownMenu>
    )
}

const QuickActionSubMenuWithIcon = ({
    fetcher,
    pathSuffix,
    label,
    icon: Icon,
    isLead = false,
}: {
    fetcher: () => Promise<OngoingOrder[] | Lead[]>;
    pathSuffix: string;
    label: string;
    icon: React.ElementType;
    isLead?: boolean;
}) => {
    const [items, setItems] = useState<GenericFetcherItem[]>([]);
    const [isLoading, setIsLoading] = useState(false);
    const [searchTerm, setSearchTerm] = useState("");

    const handleOpen = async (open: boolean) => {
        if (open) {
            setIsLoading(true);
            try {
                const fetchedItems = await fetcher();
                const mappedItems = isLead 
                    ? (fetchedItems as Lead[]).map(item => ({ id: item.id, name: item.name }))
                    : (fetchedItems as OngoingOrder[]).map(item => ({ id: item.id, name: item.orderCode }));

                setItems(mappedItems);
            } catch (error) {
                console.error(`Failed to fetch items for ${label}`, error);
            } finally {
                setIsLoading(false);
            }
        } else {
            setSearchTerm("");
        }
    };
    
    const filteredItems = items.filter(item =>
        item.name.toLowerCase().includes(searchTerm.toLowerCase())
    );

    const basePath = isLead ? '' : '/export-orders';
    
    return (
        <DropdownMenuSub onOpenChange={handleOpen}>
            <DropdownMenuSubTrigger>
                <Icon className="mr-2 h-4 w-4" />
                <span>{label}</span>
            </DropdownMenuSubTrigger>
            <DropdownMenuPortal>
                <DropdownMenuSubContent className="p-0 w-64">
                    <div className="p-2">
                        <Input
                            autoFocus
                            placeholder="Search..."
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                            className="h-8"
                            onClick={(e) => e.stopPropagation()}
                        />
                    </div>
                    <DropdownMenuSeparator/>
                    {isLoading ? (
                        <DropdownMenuItem disabled>
                            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                            Loading...
                        </DropdownMenuItem>
                    ) : (
                        <ScrollArea className="h-[200px]">
                            {filteredItems.length > 0 ? (
                                filteredItems.map(item => (
                                    <DropdownMenuItem key={item.id} asChild>
                                        <Link href={`${basePath}${pathSuffix}${item.id}`}>
                                            {item.name}
                                        </Link>
                                    </DropdownMenuItem>
                                ))
                            ) : (
                                <DropdownMenuItem disabled>No eligible items</DropdownMenuItem>
                            )}
                        </ScrollArea>
                    )}
                </DropdownMenuSubContent>
            </DropdownMenuPortal>
        </DropdownMenuSub>
    );
};
