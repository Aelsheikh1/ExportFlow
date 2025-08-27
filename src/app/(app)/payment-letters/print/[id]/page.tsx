
'use client';
import { useState, useEffect } from 'react';
import { useParams } from 'next/navigation';
import { getPaymentLetterById } from '@/app/actions';
import type { PaymentLetterWithDetails } from '@/lib/types';
import { Skeleton } from '@/components/ui/skeleton';
import { PrintPaymentLetter } from '@/components/payment-letters/print-payment-letter';
import { Button } from '@/components/ui/button';
import { Printer } from 'lucide-react';
import jsPDF from 'jspdf';
import html2canvas from 'html2canvas';

export default function PrintPage() {
  const params = useParams();
  const letterId = params?.id as string;

  const [letter, setLetter] = useState<PaymentLetterWithDetails | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (letterId) {
      getPaymentLetterById(parseInt(letterId, 10)).then((data) => {
        if (data) {
          setLetter(data);
        }
        setLoading(false);
      });
    } else {
        setLoading(false);
    }
  }, [letterId]);

  const handlePrint = () => {
    const input = document.getElementById('print-area');
    if (input) {
      html2canvas(input, { scale: 3, useCORS: true }).then((canvas) => {
        const imgData = canvas.toDataURL('image/png');
        const pdf = new jsPDF('p', 'mm', 'a4');
        const pdfWidth = pdf.internal.pageSize.getWidth();
        const canvasWidth = canvas.width;
        const ratio = pdfWidth / canvasWidth;
        const pdfHeight = canvas.height * ratio;
        
        let position = 0;
        let heightLeft = pdfHeight;

        pdf.addImage(imgData, 'PNG', 0, position, pdfWidth, pdfHeight);
        heightLeft -= pdf.internal.pageSize.getHeight();

        while (heightLeft > 0) {
          position = -heightLeft;
          pdf.addPage();
          pdf.addImage(imgData, 'PNG', 0, position, pdfWidth, pdfHeight);
          heightLeft -= pdf.internal.pageSize.getHeight();
        }
        
        pdf.save(`PaymentLetter_${letter?.letterNumber}.pdf`);
      });
    }
  };
  
  if (loading) {
    return (
      <div className="p-8 space-y-4">
        <Skeleton className="h-12 w-1/2" />
        <Skeleton className="h-64 w-full" />
        <Skeleton className="h-32 w-full" />
      </div>
    );
  }

  if (!letter) {
    return <div className="p-8 text-center">Payment Letter not found.</div>;
  }

  return (
    <div className="bg-gray-100 dark:bg-gray-800 min-h-screen flex flex-col p-4 sm:p-6">
      <div className="flex-shrink-0 mb-4">
        <div className="max-w-4xl mx-auto flex justify-end gap-2">
          <Button onClick={handlePrint}>
            <Printer className="mr-2 h-4 w-4" /> Print / Save as PDF
          </Button>
        </div>
      </div>
      <div className="flex-grow overflow-y-auto">
        <div id="print-area" className="bg-white dark:bg-gray-900 shadow-lg rounded-lg max-w-4xl mx-auto">
          <PrintPaymentLetter letter={letter} />
        </div>
      </div>
    </div>
  );
}
