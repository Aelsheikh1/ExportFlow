
'use client';

import { useState, useTransition } from 'react';
import Link from 'next/link';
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
import { MoreHorizontal, PlusCircle, Search, Trash2, Edit, MessageCircleQuestion, Loader2, List } from 'lucide-react';
import { Input } from '@/components/ui/input';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
  DropdownMenuSeparator
} from '@/components/ui/dropdown-menu';
import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { useToast } from '@/hooks/use-toast';
import { deleteLeadAction } from '@/app/actions';
import type { LeadWithQuotations } from '@/lib/types';
import { LeadDialog } from './lead-dialog';
import { Badge } from './ui/badge';
import { formatDistanceToNow, format } from 'date-fns';

interface LeadsClientProps {
  leads: LeadWithQuotations[];
}

const statusColors: { [key: string]: string } = {
    Draft: "bg-gray-400",
    Sent: "bg-blue-500",
    Confirmed: "bg-yellow-500",
    Converted: "bg-green-500",
    Cancelled: "bg-red-500",
};


export function LeadsClient({ leads: initialLeads }: LeadsClientProps) {
  const { toast } = useToast();
  const [leads, setLeads] = useState(initialLeads);
  const [searchTerm, setSearchTerm] = useState('');
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingLead, setEditingLead] = useState<LeadWithQuotations | undefined>(undefined);
  const [isDeleting, startDeleteTransition] = useTransition();
  const [isDeleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [leadToDelete, setLeadToDelete] = useState<LeadWithQuotations | null>(null);

  const [isQuotationsDialogOpen, setIsQuotationsDialogOpen] = useState(false);
  const [selectedLeadForQuotations, setSelectedLeadForQuotations] = useState<LeadWithQuotations | null>(null);

  const handleOpenDialog = (lead?: LeadWithQuotations) => {
    setEditingLead(lead);
    setIsDialogOpen(true);
  };
  
  const handleViewQuotations = (lead: LeadWithQuotations) => {
    setSelectedLeadForQuotations(lead);
    setIsQuotationsDialogOpen(true);
  };

  const handleSuccess = (newOrUpdatedLead: LeadWithQuotations) => {
    setLeads((prev) => {
      const existing = prev.find(l => l.id === newOrUpdatedLead.id);
      if (existing) {
        return prev.map(l => l.id === newOrUpdatedLead.id ? newOrUpdatedLead : l);
      }
      return [newOrUpdatedLead, ...prev].sort((a,b) => a.name.localeCompare(b.name));
    });
  };

  const handleDeleteClick = (lead: LeadWithQuotations) => {
    setLeadToDelete(lead);
    setDeleteDialogOpen(true);
  };

  const handleDeleteConfirm = () => {
    if (!leadToDelete) return;

    startDeleteTransition(async () => {
        const result = await deleteLeadAction(leadToDelete.id);
        if (result.success) {
            toast({ title: 'Lead Deleted', description: result.message });
            setLeads(prev => prev.filter(l => l.id !== leadToDelete.id));
        } else {
            toast({ variant: 'destructive', title: 'Deletion Failed', description: result.message });
        }
        setLeadToDelete(null);
        setDeleteDialogOpen(false);
    });
  };

  const filteredLeads = leads.filter((lead) => {
    const term = searchTerm.toLowerCase();
    return (
      lead.name.toLowerCase().includes(term) ||
      lead.contactPerson.toLowerCase().includes(term) ||
      lead.country.toLowerCase().includes(term)
    );
  });

  return (
    <>
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle>Leads</CardTitle>
            <CardDescription>Manage potential clients and their pre-order quotations.</CardDescription>
          </div>
          <div className="flex items-center gap-2">
            <div className="relative">
              <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                type="search"
                placeholder="Search leads..."
                className="pl-8 sm:w-[300px]"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>
            <Button onClick={() => handleOpenDialog()}>
              <PlusCircle className="mr-2 h-4 w-4" />
              New Lead
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Lead Name</TableHead>
                <TableHead>Contact Person</TableHead>
                <TableHead>Country</TableHead>
                <TableHead>Source</TableHead>
                <TableHead>Quotations</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredLeads.map((lead) => (
                <TableRow key={lead.id}>
                  <TableCell className="font-medium">{lead.name}</TableCell>
                  <TableCell>{lead.contactPerson}</TableCell>
                  <TableCell>{lead.country}</TableCell>
                  <TableCell><Badge variant="outline">{lead.source || 'N/A'}</Badge></TableCell>
                  <TableCell>
                    <Button variant="link" className="p-0 h-auto" onClick={() => handleViewQuotations(lead)} disabled={lead.quotations.length === 0}>
                      {lead.quotations.length}
                    </Button>
                  </TableCell>
                  <TableCell className="text-right">
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button aria-haspopup="true" size="icon" variant="ghost">
                          <MoreHorizontal className="h-4 w-4" />
                          <span className="sr-only">Toggle menu</span>
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuLabel>{lead.name}</DropdownMenuLabel>
                        <DropdownMenuItem asChild>
                            <Link href={`/quotations/new?leadId=${lead.id}`}><MessageCircleQuestion className="mr-2 h-4 w-4"/> New Quotation</Link>
                        </DropdownMenuItem>
                        <DropdownMenuSeparator/>
                        <DropdownMenuItem onClick={() => handleOpenDialog(lead)}>
                            <Edit className="mr-2 h-4 w-4" /> Edit Lead
                        </DropdownMenuItem>
                        <DropdownMenuItem className="text-destructive focus:text-destructive focus:bg-destructive/10" onSelect={(e) => { e.preventDefault(); handleDeleteClick(lead); }}>
                          <Trash2 className="mr-2 h-4 w-4" /> Delete Lead
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
      <LeadDialog
        isOpen={isDialogOpen}
        onOpenChange={setIsDialogOpen}
        onSuccess={handleSuccess}
        lead={editingLead}
      />
      <AlertDialog open={isDeleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
            <AlertDialogHeader>
                <AlertDialogTitle>Are you absolutely sure?</AlertDialogTitle>
                <AlertDialogDescription>
                    This action cannot be undone. This will permanently delete the lead <strong>{leadToDelete?.name}</strong> and all associated quotations.
                </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <AlertDialogAction onClick={handleDeleteConfirm} disabled={isDeleting} className="bg-destructive hover:bg-destructive/90 text-destructive-foreground">
                    {isDeleting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                    Yes, delete lead
                </AlertDialogAction>
            </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
        <Dialog open={isQuotationsDialogOpen} onOpenChange={setIsQuotationsDialogOpen}>
            <DialogContent className="sm:max-w-xl">
                <DialogHeader>
                    <DialogTitle className="flex items-center gap-2"><List className="h-5 w-5 text-primary"/>Quotations for {selectedLeadForQuotations?.name}</DialogTitle>
                    <DialogDescription>A list of all quotations associated with this lead.</DialogDescription>
                </DialogHeader>
                <div className="max-h-[60vh] overflow-y-auto -mx-6 px-6">
                    <Table>
                        <TableHeader>
                            <TableRow>
                                <TableHead>Code</TableHead>
                                <TableHead>Status</TableHead>
                                <TableHead>Last Updated</TableHead>
                                <TableHead>Action</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {selectedLeadForQuotations?.quotations.map(quote => (
                                <TableRow key={quote.id}>
                                    <TableCell className="font-mono">{quote.quotationCode}</TableCell>
                                    <TableCell>
                                        <Badge variant="outline" className="flex items-center w-fit">
                                          <span className={`h-2 w-2 rounded-full mr-2 ${statusColors[quote.status]}`}></span>
                                          {quote.status}
                                        </Badge>
                                    </TableCell>
                                    <TableCell>{format(new Date(quote.lastUpdated), 'PP')}</TableCell>
                                    <TableCell>
                                        <Button asChild variant="outline" size="sm">
                                            <Link href={`/quotations/${quote.id}`} onClick={() => setIsQuotationsDialogOpen(false)}>
                                                View
                                            </Link>
                                        </Button>
                                    </TableCell>
                                </TableRow>
                            ))}
                        </TableBody>
                    </Table>
                </div>
            </DialogContent>
        </Dialog>
    </>
  );
}
