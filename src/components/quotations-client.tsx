
'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { MoreHorizontal, PlusCircle, Search, Trash2, Edit, MessageCircleQuestion, User, Building, Loader2 } from 'lucide-react';
import { Input } from '@/components/ui/input';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
} from '@/components/ui/dropdown-menu';
import { useToast } from '@/hooks/use-toast';
import { deleteQuotationAction, addExportOrderAction } from '@/app/actions';
import type { QuotationWithLead, Lead, Client, ExportOrderForList } from '@/lib/types';
import { Badge } from './ui/badge';
import { formatDistanceToNow } from 'date-fns';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from './ui/dialog';
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from './ui/select';
import { ScrollArea } from './ui/scroll-area';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogHeader, AlertDialogTitle, AlertDialogFooter } from "@/components/ui/alert-dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

interface QuotationsClientProps {
  initialQuotations: QuotationWithLead[];
  leads: Lead[];
  clients: Client[];
  orders: ExportOrderForList[];
}

const statusColors: { [key: string]: string } = {
    Draft: "bg-gray-400",
    Sent: "bg-blue-500",
    Confirmed: "bg-yellow-500",
    Converted: "bg-green-500",
    Cancelled: "bg-red-500",
    Completed: "bg-green-600",
};

export function QuotationsClient({ initialQuotations, leads, clients, orders }: QuotationsClientProps) {
  const { toast } = useToast();
  const router = useRouter();
  const [quotations, setQuotations] = useState(initialQuotations);
  const [searchTerm, setSearchTerm] = useState('');
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [selectedEntity, setSelectedEntity] = useState<string | null>(null);
  const [quoteToDelete, setQuoteToDelete] = useState<QuotationWithLead | null>(null);
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const [isCreating, setIsCreating] = useState(false);
  const [dialogTab, setDialogTab] = useState<'leads' | 'clients' | 'all'>('all');
  const [entitySearch, setEntitySearch] = useState('');

  const combinedEntities = [
      ...leads.map(l => ({ id: `lead_${l.id}`, name: l.name, type: 'Lead' as const, entity: l })),
      ...clients.map(c => ({ id: `client_${c.id}`, name: c.name, type: 'Client' as const, entity: c }))
  ].sort((a, b) => a.name.localeCompare(b.name));

  const handleCreateQuote = async () => {
    if (!selectedEntity) {
        toast({
            variant: 'destructive',
            title: 'No Lead or Client Selected',
            description: 'Please select an entity to create a quotation for.'
        });
        return;
    }

    setIsCreating(true);
    // Value format is `${type}_${dbId}` where dbId may itself contain an underscore (e.g., lead_XXXX...)
    const [type, ...idParts] = selectedEntity.split('_');
    const id = idParts.join('_');

    if (type === 'lead') {
        setIsDialogOpen(false);
        setIsCreating(false);
        router.push(`/quotations/new?leadId=${id}`);
    } else if (type === 'client') {
        const client = clients.find(c => c.id === id);
        if (client) {
            const orderPayload = {
                clientId: client.id,
                destinationCountry: client.country,
                goodsType: 'General Goods', // Default value
                deliveryMethod: 'Sea', // Default value
                deliveryTerm: 'FOB', // Default value
                paymentTerm: 'CASH IN ADVANCE', // Default value
                currency: 'USD', // Default value
                items: [],
                bankAccountId: '', 
                portOfLoading: '',
                portOfDischarge: '',
                company: 'Makka' as const,
                exportType: 'EGY Origin' as const,
            };
            const result = await addExportOrderAction(orderPayload);
            if (result.success && result.order) {
                toast({
                    title: 'Order Created',
                    description: `Draft order ${result.order.orderCode} created for ${client.name}. Redirecting to quotation...`
                });
                router.push(`/export-orders/${result.order.id}?tab=quotation`);
            } else {
                 toast({
                    variant: 'destructive',
                    title: 'Failed to Create Order',
                    description: result.message || 'An unexpected error occurred.',
                });
            }
        }
        setIsDialogOpen(false);
        setIsCreating(false);
    }
  };

  const handleDelete = async () => {
    if (!quoteToDelete) return;

    const result = await deleteQuotationAction(quoteToDelete.id);
    if (result.success) {
      toast({ title: 'Quotation Deleted', description: result.message });
      setQuotations(prev => prev.filter(q => q.id !== quoteToDelete.id));
    } else {
      toast({ variant: 'destructive', title: 'Deletion Failed', description: result.message });
    }
    setQuoteToDelete(null);
    setIsDeleteDialogOpen(false);
  };
  
  const filterAndRenderTable = (data: QuotationWithLead[]) => {
      const filteredQuotations = data.filter((quote) => {
        const term = searchTerm.toLowerCase();
        return (
          quote.quotationCode.toLowerCase().includes(term) ||
          quote.lead.name.toLowerCase().includes(term) ||
          quote.status.toLowerCase().includes(term)
        );
      });

      return (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Quotation Code</TableHead>
                  <TableHead>Lead/Client</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Last Updated</TableHead>
                  <TableHead>Net Total</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredQuotations.length > 0 ? filteredQuotations.map((quote) => (
                  <TableRow key={quote.id}>
                    <TableCell className="font-mono">{quote.quotationCode}</TableCell>
                    <TableCell className="font-medium">{quote.lead.name}</TableCell>
                    <TableCell>
                      <Badge variant="outline" className="flex items-center w-fit">
                        <span className={`h-2 w-2 rounded-full mr-2 ${statusColors[quote.status]}`}></span>
                        {quote.status}
                      </Badge>
                    </TableCell>
                    <TableCell>{formatDistanceToNow(new Date(quote.lastUpdated), { addSuffix: true })}</TableCell>
                    <TableCell>{quote.data.currency} {quote.data.netTotal?.toFixed(2) || '0.00'}</TableCell>
                    <TableCell className="text-right">
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button aria-haspopup="true" size="icon" variant="ghost">
                              <MoreHorizontal className="h-4 w-4" />
                              <span className="sr-only">Toggle menu</span>
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuLabel>Actions</DropdownMenuLabel>
                            <DropdownMenuItem asChild>
                                <Link href={`/quotations/${quote.id}`}>
                                    <Edit className="mr-2 h-4 w-4"/> View / Edit
                                </Link>
                            </DropdownMenuItem>
                            <DropdownMenuSeparator/>
                             <DropdownMenuItem className="text-destructive focus:text-destructive focus:bg-destructive/10" onSelect={(e) => { e.preventDefault(); setQuoteToDelete(quote); setIsDeleteDialogOpen(true)}}>
                                <Trash2 className="mr-2 h-4 w-4" /> Delete
                             </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                    </TableCell>
                  </TableRow>
                )) : (
                    <TableRow>
                        <TableCell colSpan={6} className="h-24 text-center">
                            No quotations found.
                        </TableCell>
                    </TableRow>
                )}
              </TableBody>
            </Table>
      )
  };
  
  const leadQuotes = quotations.filter(q => q.status !== 'Converted' && q.status !== 'Completed');
  const clientQuotesFromOrders = orders
    .filter(o => o.quotation)
    .map(o => o.quotation as QuotationWithLead);

  const clientQuotes = [...new Map(clientQuotesFromOrders.map(item => [item.id, item])).values()];
  const allQuotes = [...new Map([...leadQuotes, ...clientQuotes].map(item => [item.id, item])).values()];


  return (
    <>
      <div className="space-y-4">
        <div>
            <h2 className="text-3xl font-bold tracking-tight font-headline">Quotes</h2>
            <p className="text-muted-foreground">Manage quotations for leads and converted clients.</p>
        </div>
        <div className="flex items-center justify-between gap-2">
            <div className="relative">
              <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                type="search"
                placeholder="Search quotes..."
                className="pl-8 sm:w-[300px]"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>
            
        </div>
        <Tabs defaultValue="leads">
            <TabsList>
                <TabsTrigger value="leads">Leads Quotes ({leadQuotes.length})</TabsTrigger>
                <TabsTrigger value="clients">Client Quotes ({clientQuotes.length})</TabsTrigger>
                <TabsTrigger value="all">All Quotes ({allQuotes.length})</TabsTrigger>
            </TabsList>
            <TabsContent value="leads">
                <Card>
                    <CardHeader>
                        <CardTitle>Leads Quotes</CardTitle>
                        <CardDescription>Quotations that have not yet been converted into an order.</CardDescription>
                         <div className="flex justify-end -mt-12">
                            <Button onClick={() => setIsDialogOpen(true)}>
                                <PlusCircle className="mr-2 h-4 w-4" />
                                Create Quote
                            </Button>
                        </div>
                    </CardHeader>
                    <CardContent>
                        {filterAndRenderTable(leadQuotes)}
                    </CardContent>
                </Card>
            </TabsContent>
            <TabsContent value="clients">
                 <Card>
                    <CardHeader>
                        <CardTitle>Client Quotes</CardTitle>
                        <CardDescription>Quotations that have been successfully converted into an order.</CardDescription>
                    </CardHeader>
                    <CardContent>
                       {filterAndRenderTable(clientQuotes)}
                    </CardContent>
                </Card>
            </TabsContent>
             <TabsContent value="all">
                 <Card>
                    <CardHeader>
                        <CardTitle>All Quotes</CardTitle>
                        <CardDescription>A complete list of all quotations in the system.</CardDescription>
                    </CardHeader>
                    <CardContent>
                       {filterAndRenderTable(allQuotes)}
                    </CardContent>
                </Card>
            </TabsContent>
        </Tabs>
      </div>
      
      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="sm:max-w-[720px] p-0 overflow-hidden bg-background">
            <DialogHeader className="px-6 pt-5 pb-4 border-b bg-primary/5">
                <DialogTitle className="flex items-center gap-2"><MessageCircleQuestion className="h-5 w-5"/>Create New Quotation</DialogTitle>
                <DialogDescription>
                    Choose a Lead to make a quotation, or pick a Client to create a draft order then continue to quotation.
                </DialogDescription>
            </DialogHeader>
            <div className="p-6 space-y-3">
              <Tabs value={dialogTab} onValueChange={(v) => setDialogTab(v as typeof dialogTab)}>
                <TabsList className="grid grid-cols-3 w-full bg-muted/60">
                  <TabsTrigger value="all">All</TabsTrigger>
                  <TabsTrigger value="leads">Leads</TabsTrigger>
                  <TabsTrigger value="clients">Clients</TabsTrigger>
                </TabsList>
                <div className="mt-3">
                  <div className="relative">
                    <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                    <Input
                      placeholder="Search by name, country or email..."
                      className="pl-8"
                      value={entitySearch}
                      onChange={(e) => setEntitySearch(e.target.value)}
                    />
                    {entitySearch && (
                      <button
                        type="button"
                        aria-label="Clear search"
                        onClick={() => setEntitySearch('')}
                        className="absolute right-2.5 top-2.5 h-5 px-2 rounded text-xs bg-muted hover:bg-muted/80 text-muted-foreground"
                      >
                        Clear
                      </button>
                    )}
                  </div>
                </div>
                {
                  (() => {
                    const term = entitySearch.toLowerCase();
                    const leadItems = leads
                      .filter(l =>
                        l.name.toLowerCase().includes(term) ||
                        (l.country || '').toLowerCase().includes(term) ||
                        (l.email || '').toLowerCase().includes(term)
                      )
                      .map(l => ({
                        type: 'Lead' as const,
                        key: `lead_${l.id}`,
                        name: l.name,
                        sub: l.email || l.country || 'No details',
                      }));
                    const clientItems = clients
                      .filter(c =>
                        c.name.toLowerCase().includes(term) ||
                        (c.country || '').toLowerCase().includes(term) ||
                        (c.email || '').toLowerCase().includes(term)
                      )
                      .map(c => ({
                        type: 'Client' as const,
                        key: `client_${c.id}`,
                        name: c.name,
                        sub: c.email || c.country || 'No details',
                      }));

                    const allItems = [...leadItems, ...clientItems].sort((a, b) => a.name.localeCompare(b.name));

                    const renderList = (items: typeof allItems) => (
                      <ScrollArea className="h-64 rounded-md border">
                        <div className="divide-y">
                          {items.length === 0 && (
                            <div className="p-4 text-sm text-muted-foreground">No matches found.</div>
                          )}
                          {items.map(item => {
                            const isSelected = selectedEntity === item.key;
                            return (
                              <button
                                type="button"
                                key={item.key}
                                onClick={() => setSelectedEntity(item.key)}
                                className={`w-full text-left px-3 py-2 transition-colors flex items-center gap-3 border-l-2 
                                  ${item.type === 'Lead' ? 'border-blue-500/60' : 'border-amber-500/60'}
                                  hover:bg-accent/50 ${isSelected ? 'bg-accent' : ''}`}
                              >
                                <div className="h-8 w-8 rounded-full bg-muted flex items-center justify-center">
                                  {item.type === 'Lead' ? <User className="h-4 w-4"/> : <Building className="h-4 w-4"/>}
                                </div>
                                <div className="min-w-0 flex-1">
                                  <div className="flex items-center gap-2">
                                    <span className="font-medium truncate">{item.name}</span>
                                    <Badge variant={item.type === 'Lead' ? 'default' : 'secondary'} className="shrink-0">
                                      {item.type}
                                    </Badge>
                                  </div>
                                  <div className="text-xs text-muted-foreground truncate">{item.sub}</div>
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      </ScrollArea>
                    );

                    return (
                      <>
                        <TabsContent value="all">{renderList(allItems)}</TabsContent>
                        <TabsContent value="leads">{renderList(leadItems)}</TabsContent>
                        <TabsContent value="clients">{renderList(clientItems)}</TabsContent>
                      </>
                    );
                  })()
                }
              </Tabs>
            </div>
            <DialogFooter>
                <div className="mr-auto text-sm text-muted-foreground">
                  {selectedEntity ? (
                    <span>Selected: <code className="font-mono">{selectedEntity}</code></span>
                  ) : (
                    <span>Pick a lead or client to proceed</span>
                  )}
                </div>
                <Button variant="outline" onClick={() => setIsDialogOpen(false)}>Cancel</Button>
                <Button onClick={handleCreateQuote} disabled={!selectedEntity || isCreating}>
                    {isCreating && <Loader2 className="mr-2 h-4 w-4 animate-spin"/>}
                    Proceed
                </Button>
            </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={isDeleteDialogOpen} onOpenChange={setIsDeleteDialogOpen}>
        <AlertDialogContent>
            <AlertDialogHeader>
                <AlertDialogTitle>Are you sure?</AlertDialogTitle>
                <AlertDialogDescription>
                    This will permanently delete quotation <strong>{quoteToDelete?.quotationCode}</strong>. This action cannot be undone.
                </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
                <AlertDialogCancel onClick={() => setQuoteToDelete(null)}>Cancel</AlertDialogCancel>
                <AlertDialogAction onClick={handleDelete} className="bg-destructive hover:bg-destructive/90">Delete</AlertDialogAction>
            </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
