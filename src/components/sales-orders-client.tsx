
"use client";

import { useState } from 'react';
import Link from 'next/link';
import jsPDF from 'jspdf';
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
import { Eye, FileDown, Search, ArrowRight, FileText } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Badge } from './ui/badge';
import type { SalesOrderForList, GeneratedDocument } from '@/lib/types';
import { format } from 'date-fns';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';

interface SalesOrdersClientProps {
  salesOrders: SalesOrderForList[];
}

const statusColors: { [key: string]: string } = {
  "SO Generated": "bg-teal-500",
  "Shipping": "bg-fuchsia-500",
  "Completed": "bg-green-500",
};

export function SalesOrdersClient({ salesOrders }: SalesOrdersClientProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [isViewerOpen, setIsViewerOpen] = useState(false);
  const [viewingDoc, setViewingDoc] = useState<GeneratedDocument | null>(null);

  const filteredSalesOrders = salesOrders.filter((so) => {
    const term = searchTerm.toLowerCase();
    return (
      so.orderCode.toLowerCase().includes(term) ||
      so.clientName.toLowerCase().includes(term) ||
      so.status.toLowerCase().includes(term)
    );
  });
  
  const handleDownloadPdf = (so: SalesOrderForList) => {
    if (!so.salesOrderDocument) return;

    const doc = so.salesOrderDocument;
    const pdf = new jsPDF({ orientation: 'p', unit: 'pt', format: 'a4' });
    pdf.html(doc.content, {
        callback: (docToSave) => docToSave.save(doc.fileName),
        margin: [40, 40, 40, 40],
        autoPaging: 'text',
        width: 515,
        windowWidth: 800,
    });
  };

  const handleViewPdf = (so: SalesOrderForList) => {
    if (!so.salesOrderDocument) return;
    setViewingDoc(so.salesOrderDocument);
    setIsViewerOpen(true);
  };

  return (
    <>
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <div>
          <CardTitle>Sales Orders</CardTitle>
          <CardDescription>A list of all generated Sales Orders from your export operations.</CardDescription>
        </div>
        <div className="relative">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            type="search"
            placeholder="Search orders..."
            className="pl-8 sm:w-[300px]"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
      </CardHeader>
      <CardContent>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Order Code</TableHead>
              <TableHead>SO Date</TableHead>
              <TableHead>Client</TableHead>
              <TableHead>Destination</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filteredSalesOrders.map((so) => (
              <TableRow key={so.id}>
                <TableCell className="font-mono">{so.orderCode}</TableCell>
                <TableCell>{format(new Date(so.data.salesOrderDate!), 'PPP')}</TableCell>
                <TableCell className="font-medium">{so.clientName}</TableCell>
                <TableCell>{so.destinationCountry}</TableCell>
                <TableCell>
                  <Badge variant="outline" className="flex items-center w-fit">
                    <span className={`h-2 w-2 rounded-full mr-2 ${statusColors[so.status]}`}></span>
                    {so.status}
                  </Badge>
                </TableCell>
                <TableCell className="text-right space-x-2">
                   <Button variant="outline" size="sm" asChild>
                    <Link href={`/export-orders/${so.id}`}>
                        <ArrowRight className="mr-2 h-4 w-4" /> Go to Order
                    </Link>
                  </Button>
                   <Button variant="outline" size="sm" onClick={() => handleViewPdf(so)} disabled={!so.salesOrderDocument}>
                      <Eye className="mr-2 h-4 w-4" /> View SO
                  </Button>
                  <Button variant="outline" size="sm" onClick={() => handleDownloadPdf(so)} disabled={!so.salesOrderDocument}>
                      <FileDown className="mr-2 h-4 w-4" /> Download SO
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </CardContent>
    </Card>

    <Dialog open={isViewerOpen} onOpenChange={setIsViewerOpen}>
        <DialogContent className="max-w-4xl h-[90vh] flex flex-col">
            <DialogHeader>
                <DialogTitle className="flex items-center gap-2"><FileText/> {viewingDoc?.fileName}</DialogTitle>
                <DialogDescription>Sales Order Preview</DialogDescription>
            </DialogHeader>
            <div className="flex-grow border rounded-md overflow-hidden">
                {viewingDoc && (
                     <iframe 
                        srcDoc={viewingDoc.content} 
                        className="w-full h-full border-0" 
                        title={viewingDoc.fileName}
                    />
                )}
            </div>
        </DialogContent>
    </Dialog>
    </>
  );
}
