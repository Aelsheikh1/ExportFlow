
'use client';

import { useState } from 'react';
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
import { MoreHorizontal, PlusCircle, Search, Trash2, Printer, Edit } from 'lucide-react';
import { Input } from '@/components/ui/input';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
  DropdownMenuSeparator
} from '@/components/ui/dropdown-menu';
import { useToast } from '@/hooks/use-toast';
import { deletePaymentLetterAction } from '@/app/actions';
import type { PaymentLetterWithDetails } from '@/lib/types';
import { PaymentLetterDialog } from './payment-letter-dialog';
import { Badge } from '../ui/badge';
import { format } from 'date-fns';
import type { User } from 'lucia';
import { PrintPaymentLetterDialog } from './print-payment-letter-dialog';

interface PaymentLettersTableProps {
  initialLetters: PaymentLetterWithDetails[];
  user: User | null;
}

export function PaymentLettersTable({ initialLetters, user }: PaymentLettersTableProps) {
  const { toast } = useToast();
  const [letters, setLetters] = useState(initialLetters);
  const [searchTerm, setSearchTerm] = useState('');
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingLetter, setEditingLetter] = useState<PaymentLetterWithDetails | undefined>(undefined);
  const [letterToPrint, setLetterToPrint] = useState<PaymentLetterWithDetails | null>(null);
  const [isPrintDialogOpen, setIsPrintDialogOpen] = useState(false);

  const handleOpenDialog = (letter?: PaymentLetterWithDetails) => {
    setEditingLetter(letter);
    setIsDialogOpen(true);
  };

  const handleSuccess = (newOrUpdatedLetter: PaymentLetterWithDetails) => {
    setLetters((prev) => {
      const existing = prev.find(l => l.id === newOrUpdatedLetter.id);
      if (existing) {
        return prev.map(l => l.id === newOrUpdatedLetter.id ? newOrUpdatedLetter : l);
      }
      return [newOrUpdatedLetter, ...prev].sort((a,b) => b.id - a.id);
    });
  };

  const handleDelete = async (id: number) => {
    if (!confirm('Are you sure you want to delete this payment letter? This cannot be undone.')) {
      return;
    }
    const result = await deletePaymentLetterAction(id);
    if (result.success) {
      toast({ title: 'Payment Letter Deleted', description: result.message });
      setLetters(prev => prev.filter(l => l.id !== id));
    } else {
      toast({ variant: 'destructive', title: 'Deletion Failed', description: result.message });
    }
  };

  const handlePrint = (letter: PaymentLetterWithDetails) => {
    setLetterToPrint(letter);
    setIsPrintDialogOpen(true);
  };

  const filteredLetters = letters.filter((letter) => {
    const term = searchTerm.toLowerCase();
    return (
      letter.letterNumber.toLowerCase().includes(term) ||
      letter.requester.toLowerCase().includes(term) ||
      (letter.order?.orderCode?.toLowerCase() || '').includes(term) ||
      letter.beneficiaries.some(b => b.name.toLowerCase().includes(term))
    );
  });

  const totalAmountByCurrency = (beneficiaries: PaymentLetterWithDetails['beneficiaries']) => {
    const totals: Record<string, number> = {};
    beneficiaries.forEach(b => {
        totals[b.currency] = (totals[b.currency] || 0) + b.amount;
    });
    return Object.entries(totals);
  }

  const currencyColors: { [key: string]: string } = {
    USD: "bg-green-100 text-green-800 border-green-200 dark:bg-green-900/50 dark:text-green-300 dark:border-green-700",
    EUR: "bg-blue-100 text-blue-800 border-blue-200 dark:bg-blue-900/50 dark:text-blue-300 dark:border-blue-700",
    EGP: "bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-900/50 dark:text-amber-300 dark:border-amber-700",
  }

  return (
    <>
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle>Payment Letters</CardTitle>
            <CardDescription>Manage all payment requests for logistics, insurance, and other services.</CardDescription>
          </div>
          <div className="flex items-center gap-2">
            <div className="relative">
              <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                type="search"
                placeholder="Search letters..."
                className="pl-8 sm:w-[300px]"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>
            <Button onClick={() => handleOpenDialog()}>
              <PlusCircle className="mr-2 h-4 w-4" />
              New Letter
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Letter #</TableHead>
                <TableHead>Date</TableHead>
                <TableHead>Order #</TableHead>
                <TableHead>Company</TableHead>
                <TableHead>Requester</TableHead>
                <TableHead>Total Amount</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredLetters.map((letter) => (
                <TableRow key={letter.id}>
                  <TableCell className="font-mono">{letter.letterNumber}</TableCell>
                  <TableCell>{format(new Date(letter.letterDate), 'PPP')}</TableCell>
                  <TableCell>
                    {letter.orderId ? (
                         <Link href={`/export-orders/${letter.orderId}`} className="hover:underline text-primary">
                            {letter.order?.orderCode}
                         </Link>
                    ) : (
                        <span className="text-muted-foreground">General</span>
                    )}
                  </TableCell>
                  <TableCell>
                    <Badge variant={letter.company === 'Makka' ? 'default' : 'secondary'}>
                        {letter.company}
                    </Badge>
                  </TableCell>
                  <TableCell>{letter.requester}</TableCell>
                  <TableCell className="font-semibold">
                    <div className="flex flex-col gap-1">
                      {totalAmountByCurrency(letter.beneficiaries).map(([currency, amount]) => (
                        <Badge key={currency} variant="outline" className={`w-fit ${currencyColors[currency]}`}>
                          {amount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} {currency}
                        </Badge>
                      ))}
                    </div>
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
                        <DropdownMenuLabel>Actions</DropdownMenuLabel>
                        <DropdownMenuItem onClick={() => handleOpenDialog(letter)}>
                            <Edit className="mr-2 h-4 w-4" /> Edit
                        </DropdownMenuItem>
                         <DropdownMenuItem onClick={() => handlePrint(letter)}>
                             <Printer className="mr-2 h-4 w-4" /> Print / View
                        </DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem className="text-destructive" onClick={() => handleDelete(letter.id)}>
                          <Trash2 className="mr-2 h-4 w-4" /> Delete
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

      <PaymentLetterDialog
        isOpen={isDialogOpen}
        onOpenChange={setIsDialogOpen}
        onSuccess={handleSuccess}
        letter={editingLetter}
        defaultValues={{
            requester: user?.displayName || '',
        }}
      />
      {letterToPrint && (
        <PrintPaymentLetterDialog 
            isOpen={isPrintDialogOpen}
            onOpenChange={setIsPrintDialogOpen}
            letter={letterToPrint}
        />
      )}
    </>
  );
}
