
'use client';

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { useToast } from '@/hooks/use-toast';
import type { PaymentLetterWithDetails } from '@/lib/types';
import { Printer, Download } from 'lucide-react';
import jsPDF from 'jspdf';
import html2canvas from 'html2canvas';
import { PrintPaymentLetter } from './print-payment-letter';
import { ScrollArea } from '../ui/scroll-area';

interface PrintPaymentLetterDialogProps {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  letter: PaymentLetterWithDetails | null;
}

export function PrintPaymentLetterDialog({ isOpen, onOpenChange, letter }: PrintPaymentLetterDialogProps) {
  const { toast } = useToast();

  const handleAction = (action: 'print' | 'pdf') => {
    if (!letter) {
        toast({ variant: 'destructive', title: 'Error', description: 'No letter data to print.' });
        return;
    }
    const input = document.getElementById(`print-area-${letter.id}`);
    if (input) {
      html2canvas(input, { scale: 3, useCORS: true }).then((canvas) => {
        const imgData = canvas.toDataURL('image/png');
        if (action === 'print') {
          const printWindow = window.open('', '_blank');
          if (printWindow) {
            printWindow.document.write('<html><head><title>Print Payment Letter</title></head><body><img src="' + imgData + '" style="width:100%;"></body></html>');
            printWindow.document.close();
            printWindow.focus();
            setTimeout(() => {
                printWindow.print();
                printWindow.close();
            }, 500);
          }
        } else {
          const pdf = new jsPDF('p', 'mm', 'a4');
          const pdfWidth = pdf.internal.pageSize.getWidth();
          const canvasWidth = canvas.width;
          const ratio = pdfWidth / canvasWidth;
          const pdfHeight = canvas.height * ratio;
          pdf.addImage(imgData, 'PNG', 0, 0, pdfWidth, pdfHeight);
          pdf.save(`PaymentLetter_${letter?.letterNumber}.pdf`);
        }
      });
    }
  };

  if (!isOpen || !letter) {
    return null;
  }

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl h-[90vh] flex flex-col p-0">
        <DialogHeader className="p-6 pb-4">
          <DialogTitle>Print Preview: {letter?.letterNumber}</DialogTitle>
          <DialogDescription>
            Review the document below. You can print it directly or save it as a PDF.
          </DialogDescription>
        </DialogHeader>
        <ScrollArea className="flex-1 bg-muted/50 p-6">
           <div id={`print-area-${letter?.id}`} className="bg-white shadow-lg rounded-lg max-w-4xl mx-auto">
              {letter && <PrintPaymentLetter letter={letter} />}
           </div>
        </ScrollArea>
        <DialogFooter className="p-6 border-t">
            <Button variant="outline" onClick={() => onOpenChange(false)}>Close</Button>
            <Button onClick={() => handleAction('print')}><Printer className="mr-2 h-4 w-4"/>Print</Button>
            <Button onClick={() => handleAction('pdf')}><Download className="mr-2 h-4 w-4"/>Save as PDF</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
