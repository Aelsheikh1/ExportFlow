

"use client";

import { useState, useTransition, useRef } from "react";
import { format } from "date-fns";
import { useToast } from "@/hooks/use-toast";
import { saveSalesOrderAction, uploadOrderDocumentAction, deleteUploadedDocumentAction } from "@/app/actions";
import type { ExportOrderWithClient, OrderItem, CompanySettings, GeneratedDocument, UploadedDocument } from "@/lib/types";
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Loader2, Save, Printer, ShoppingCart, FileDown, Pencil, RefreshCcw, Upload, Building, Eye, FileText, ChevronLeft, ChevronRight, Trash2 } from "lucide-react";
import jsPDF from "jspdf";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Label } from "../ui/label";
import { Separator } from "../ui/separator";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from '../ui/alert-dialog';
import { Badge } from "../ui/badge";

function UploadSubmitButton({ isPending }: { isPending: boolean }) {
    return (
        <Button type="submit" disabled={isPending} className="w-full sm:w-auto">
            {isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Upload className="mr-2 h-4 w-4" />}
            Upload Waiver
        </Button>
    )
}

interface GeneratedDocsViewerProps {
    docs: GeneratedDocument[];
}

function GeneratedDocsViewer({ docs }: GeneratedDocsViewerProps) {
    const [isDialogOpen, setIsDialogOpen] = useState(false);
    const [selectedDoc, setSelectedDoc] = useState<GeneratedDocument | null>(null);

    const handleView = (doc: GeneratedDocument) => {
        setSelectedDoc(doc);
        setIsDialogOpen(true);
    };

    const handleDownload = (doc: GeneratedDocument) => {
        const pdf = new jsPDF({
            orientation: 'p',
            unit: 'pt',
            format: 'a4',
        });
        pdf.html(doc.content, {
            callback: (docToSave) => docToSave.save(doc.fileName),
            margin: [40, 40, 40, 40],
            autoPaging: 'text',
            width: 515,
            windowWidth: 800,
        });
    };

    if (docs.length === 0) return null;

    return (
        <>
            <div className="mt-6 pt-6 border-t">
                <h3 className="text-lg font-semibold mb-2">Generated Sales Orders</h3>
                <div className="rounded-md border">
                    <Table>
                        <TableHeader>
                            <TableRow>
                                <TableHead>File Name</TableHead>
                                <TableHead className="text-right">Actions</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {docs.map(doc => (
                                <TableRow key={doc.id}>
                                    <TableCell className="font-medium flex items-center gap-2">
                                        <FileText className="h-4 w-4 text-muted-foreground" />
                                        {doc.fileName}
                                    </TableCell>
                                    <TableCell className="text-right">
                                        <Button variant="outline" size="sm" onClick={() => handleView(doc)}><Eye className="mr-2 h-4 w-4" />View</Button>
                                        <Button variant="outline" size="sm" className="ml-2" onClick={() => handleDownload(doc)}><Printer className="mr-2 h-4 w-4" />Download</Button>
                                    </TableCell>
                                </TableRow>
                            ))}
                        </TableBody>
                    </Table>
                </div>
            </div>
            <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
                <DialogContent className="max-w-4xl h-[90vh]">
                    <DialogHeader>
                        <DialogTitle>{selectedDoc?.fileName}</DialogTitle>
                    </DialogHeader>
                    <div className="h-full overflow-auto border rounded-md bg-white dark:bg-gray-800">
                        {selectedDoc && <div dangerouslySetInnerHTML={{ __html: selectedDoc.content }} />}
                    </div>
                </DialogContent>
            </Dialog>
        </>
    );
}

interface OrderSalesOrderProps {
  order: ExportOrderWithClient;
  settings: CompanySettings;
  onDataChange: (updatedOrder: ExportOrderWithClient) => void;
  onNavigate: (tab: string) => void;
}

export function OrderSalesOrder({ order, settings, onDataChange, onNavigate }: OrderSalesOrderProps) {
  const { toast } = useToast();
  const [items, setItems] = useState<OrderItem[]>(order.data.items || []);
  const [factoryName, setFactoryName] = useState(order.data.factoryName || '');
  const [isPending, startTransition] = useTransition();
  const [isUploading, startUploadTransition] = useTransition();
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);
  const [previewContent, setPreviewContent] = useState<GeneratedDocument | null>(null);
  const waiverFormRef = useRef<HTMLFormElement>(null);
  const [isViewerOpen, setIsViewerOpen] = useState(false);
  const [viewingDoc, setViewingDoc] = useState<UploadedDocument | null>(null);

  const isSOGenerated = order.status === 'SO Generated' || order.status === 'Completed';
  const generatedSOs = order.generatedDocuments.filter(doc => doc.docType === 'Sales Order');
  const factoryWaivers = order.uploadedDocuments.filter(doc => doc.type === 'Factory Waiver');

  const handleItemChange = (index: number, field: keyof OrderItem, value: string | number) => {
    const newItems = [...items];
    (newItems[index] as any)[field] = value;
    setItems(newItems);
  };
  
  const generatePrintableHTML = (): GeneratedDocument => {
    const header = `
        <div style="display: flex; justify-content: space-between; align-items: flex-start; padding-bottom: 1.5rem; border-bottom: 2px solid #e5e7eb;">
            <div>
                ${settings.companyProfiles[order.company]?.logoUrl ? `<img src="${settings.companyProfiles[order.company]?.logoUrl}" alt="Company Logo" style="height: 50px; margin-bottom: 1rem;" />` : ''}
                <h2 style="font-size: 1.875rem; font-weight: 700; color: #111827;">Sales Order</h2>
                <p style="color: #6b7280;">Order #: ${order.orderCode}</p>
            </div>
            <div style="text-align: right;">
                <p style="font-size: 1.125rem; font-weight: 600;">${settings.companyProfiles[order.company]?.name}</p>
                <p style="color: #6b7280; font-size: 0.875rem;">${settings.companyProfiles[order.company]?.address}</p>
                <p style="color: #6b7280; font-size: 0.875rem;">${settings.companyProfiles[order.company]?.email} | ${settings.companyProfiles[order.company]?.phone}</p>
            </div>
        </div>
    `;

    const partiesInfo = `
        <div style="display: grid; grid-template-columns: repeat(2, 1fr); gap: 2rem; margin-top: 1.5rem; margin-bottom: 2rem;">
            <div>
                <p style="font-weight: 600; color: #6b7280; margin-bottom: 0.5rem; font-size: 0.75rem; text-transform: uppercase;">Bill To</p>
                <p style="font-weight: 700;">${order.clientName}</p>
                <p style="font-size: 0.875rem;">${order.data.clientAddress || order.client.country}</p>
            </div>
            <div style="text-align: right;">
                <p style="font-weight: 600; font-size: 0.875rem;">SO Date:</p>
                <p style="font-size: 0.875rem;">${format(new Date(), 'PPP')}</p>
                <p style="font-weight: 600; margin-top: 1rem; font-size: 0.875rem;">Quotation #:</p>
                <p style="font-size: 0.875rem;">${order.orderCode}</p>
            </div>
        </div>
    `;
    
    const termsSection = `
        <div style="margin-top: 2.5rem; background-color: #f9fafb; padding: 1rem; border-radius: 0.5rem; font-size: 0.875rem;">
            <h3 style="font-size: 1rem; font-weight: 600; color: #1F2937; margin:0 0 1rem 0; border-bottom: 1px solid #e5e7eb; padding-bottom: 0.5rem;">Terms & Logistics</h3>
            <table style="width: 100%;">
                <tr>
                    <td style="padding: 0.25rem 0; font-weight: 500; color: #4b5563; width: 150px;">Payment Terms:</td>
                    <td style="padding: 0.25rem 0;">${order.data.paymentTerm || 'N/A'}</td>
                </tr>
                 <tr>
                    <td style="padding: 0.25rem 0; font-weight: 500; color: #4b5563;">Delivery Terms:</td>
                    <td style="padding: 0.25rem 0;">${order.data.deliveryTerm || 'N/A'}</td>
                </tr>
                 <tr>
                    <td style="padding: 0.25rem 0; font-weight: 500; color: #4b5563;">Delivery Method:</td>
                    <td style="padding: 0.25rem 0;">${order.data.deliveryMethod || 'N/A'}</td>
                </tr>
                 <tr>
                    <td style="padding: 0.25rem 0; font-weight: 500; color: #4b5563;">Port of Loading:</td>
                    <td style="padding: 0.25rem 0;">${order.data.portOfLoading || 'N/A'}</td>
                </tr>
                 <tr>
                    <td style="padding: 0.25rem 0; font-weight: 500; color: #4b5563;">Port of Discharge:</td>
                    <td style="padding: 0.25rem 0;">${order.data.portOfDischarge || 'N/A'}</td>
                </tr>
            </table>
        </div>
    `;

    const itemsTable = `
        <div style="padding-top: 1.5rem;">
            <table style="width: 100%; border-collapse: collapse; font-size: 14px;">
                <thead>
                    <tr style="background-color: #eef2ff; color: #312e81;">
                        <th style="padding: 0.75rem; text-align: left; font-weight: 600;">#</th>
                        <th style="padding: 0.75rem; text-align: left; font-weight: 600;">ITEM DESCRIPTION</th>
                        <th style="padding: 0.75rem; text-align: left; font-weight: 600;">ERP CODE</th>
                        <th style="padding: 0.75rem; text-align: right; font-weight: 600;">QTY.</th>
                        <th style="padding: 0.75rem; text-align: right; font-weight: 600;">UNIT PRICE</th>
                        <th style="padding: 0.75rem; text-align: right; font-weight: 600;">TOTAL</th>
                    </tr>
                </thead>
                <tbody>
                    ${items.map((item, index) => `
                        <tr style="border-bottom: 1px solid #e5e7eb;">
                            <td style="padding: 0.75rem; vertical-align: top;">${index + 1}</td>
                            <td style="padding: 0.75rem; vertical-align: top; font-weight: 500;">${item.description}</td>
                            <td style="padding: 0.75rem; vertical-align: top;">${item.itemERPCode || ''}</td>
                            <td style="padding: 0.75rem; text-align: right; vertical-align: top;">${item.quantity}</td>
                            <td style="padding: 0.75rem; text-align: right; vertical-align: top;">$${(Number(item.unitPrice) || 0).toFixed(2)}</td>
                            <td style="padding: 0.75rem; text-align: right; vertical-align: top; font-weight: 500;">$${(Number(item.totalPrice) || 0).toFixed(2)}</td>
                        </tr>
                    `).join('')}
                </tbody>
            </table>
        </div>
    `;

    const totalsSection = `
        <div style="display: flex; justify-content: flex-end; margin-top: 1.5rem;">
            <div style="width: 40%; font-size: 14px;">
                <div style="display: grid; grid-template-columns: repeat(2, 1fr); text-align: right;">
                    <p style="padding: 0.5rem; color: #4b5563;">Subtotal</p>
                    <p style="padding: 0.5rem; font-weight: 500;">$${(Number(order.data.itemsSubTotal) || 0).toFixed(2)}</p>
                    <p style="padding: 0.5rem; color: #4b5563;">Discounts</p>
                    <p style="padding: 0.5rem; font-weight: 500;">$${(Number(order.data.discountAmount) || 0).toFixed(2)}</p>
                    <p style="padding: 0.5rem; color: #4b5563;">Other Fees</p>
                    <p style="padding: 0.5rem; font-weight: 500;">$${(Number(order.data.expensesTotal) || 0).toFixed(2)}</p>
                    <p style="padding: 1rem 0.5rem; color: #1e3a8a; font-weight: 700; background-color: #eef2ff; border-top: 2px solid #c7d2fe; font-size: 16px;">TOTAL</p>
                    <p style="padding: 1rem 0.5rem; font-weight: 700; background-color: #eef2ff; border-top: 2px solid #c7d2fe; font-size: 16px;">$${(Number(order.data.netTotal) || 0).toFixed(2)}</p>
                </div>
            </div>
        </div>
    `;
    
    const htmlContent = `
    <!DOCTYPE html>
    <html>
      <head>
        <title>Sales Order - ${order.orderCode}</title>
        <style> body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif; } </style>
      </head>
      <body>
        <div style="max-width: 800px; margin: auto; padding: 2rem; background-color: white;">
          ${header}
          ${partiesInfo}
          ${itemsTable}
          ${totalsSection}
          ${termsSection}
        </div>
      </body>
    </html>
    `;

    const salesOrderNumber = order.data.expoSalesOrderNumber || order.orderCode.replace('EXP', 'SO');
    const clientAka = order.client?.aka || order.clientName;
    const revNumber = generatedSOs.length + 1;
    const revSuffix = revNumber > 1 ? `_REV${revNumber}` : '';
    
    return {
        fileName: `SalesOrder${salesOrderNumber} - ${order.orderCode} - ${clientAka}${revSuffix}.pdf`,
        docType: 'Sales Order',
        versionType: 'Final',
        content: htmlContent,
    };
  };

  const handleSaveChanges = () => {
    if (!previewContent) {
        toast({ variant: 'destructive', title: 'Error', description: 'Please generate the Sales Order first.'});
        return;
    }
    
    const salesOrderData = {
        ...previewContent,
        data: {
            ...order.data,
            factoryName: factoryName,
            items: items
        }
    };

    startTransition(async () => {
      const result = await saveSalesOrderAction(order.id, items, salesOrderData);
      if (result.success) {
        toast({ title: "Success", description: result.message });
        setIsPreviewOpen(false);
      } else {
        toast({ variant: "destructive", title: "Error", description: result.message });
      }
    });
  };

  const handleGenerateClick = () => {
    setPreviewContent(generatePrintableHTML());
    setIsPreviewOpen(true);
  };
  
  const handlePrint = () => {
    const content = previewContent?.content || generatePrintableHTML().content;
    const printWindow = window.open("", "_blank");
    if (printWindow) {
      printWindow.document.write(content);
      printWindow.document.close();
      printWindow.focus();
      setTimeout(() => {
        printWindow.print();
        printWindow.close();
      }, 500);
    }
  };

  const handleExportPdf = () => {
    const content = previewContent?.content || generatePrintableHTML().content;
    const pdf = new jsPDF({
        orientation: 'p',
        unit: 'pt',
        format: 'a4',
    });
    pdf.html(content, {
        callback: (doc) => {
            doc.save(`SalesOrder_${order.orderCode}.pdf`);
        },
        margin: [40, 40, 40, 40],
        autoPaging: 'text',
        width: 515,
        windowWidth: 800,
    });
  }

  const handleWaiverUpload = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const file = formData.get('file') as File;

    if (!file || file.size === 0) {
        toast({
            variant: "destructive",
            title: "No file selected",
            description: "Please select a file to upload.",
        });
        return;
    }
    
    startUploadTransition(async () => {
        const result = await uploadOrderDocumentAction(formData);
        if (result.success) {
            toast({ title: "Document Uploaded", description: `Successfully uploaded ${result.document?.name}.` });
            waiverFormRef.current?.reset();
        } else {
            toast({ variant: "destructive", title: "Upload Failed", description: result.message || "An unexpected error occurred." });
        }
    });
  }
  
    const handleViewWaiver = (doc: UploadedDocument) => {
        setViewingDoc(doc);
        setIsViewerOpen(true);
    };

    const handleDeleteWaiver = async (docId: string) => {
        startUploadTransition(async () => {
            const result = await deleteUploadedDocumentAction(docId);
            if (result.success) {
                toast({ title: "Success", description: result.message });
            } else {
                toast({ variant: "destructive", title: "Error", description: result.message });
            }
        });
    };

  return (
    <>
      <Card className="mt-4">
        <CardHeader>
          <div className="flex justify-between items-center">
              <div>
                  <CardTitle className="flex items-center gap-2 font-headline text-2xl"><ShoppingCart className="text-primary"/> Expo Sales Order</CardTitle>
                  <CardDescription>
                      This is an internal document for ERP and logistics. Input ERP codes, weights, and dimensions, then save to complete this stage.
                  </CardDescription>
              </div>
              <div className="flex items-center gap-2">
                  <Button onClick={handleGenerateClick} disabled={isPending}>
                      {isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : isSOGenerated ? <RefreshCcw className="mr-2 h-4 w-4" /> : <Save className="mr-2 h-4 w-4" />}
                      {isSOGenerated ? "Generate Revised SO" : "Generate Sales Order"}
                  </Button>
              </div>
          </div>
        </CardHeader>
        <CardContent>
          <div className="mt-2 rounded-lg border overflow-x-auto">
              <Table>
                  <TableHeader>
                      <TableRow className="bg-muted/50 hover:bg-muted/50">
                          <TableHead className="w-16 text-center">#</TableHead>
                          <TableHead className="min-w-[250px]">Description</TableHead>
                          <TableHead className="min-w-[150px]">ERP Code</TableHead>
                          <TableHead className="min-w-[100px] text-center">Qty</TableHead>
                          <TableHead className="min-w-[120px]">Net Wt (kg)</TableHead>
                          <TableHead className="min-w-[120px]">Gross Wt (kg)</TableHead>
                          <TableHead className="min-w-[200px]">Dimensions (cm)</TableHead>
                      </TableRow>
                  </TableHeader>
                  <TableBody>
                      {items.map((item, index) => (
                          <TableRow key={item.id}>
                              <TableCell className="font-medium text-muted-foreground text-center">{index + 1}</TableCell>
                              <TableCell className="font-medium">{item.description}</TableCell>
                              <TableCell>
                                  <div className="relative flex items-center">
                                      <Pencil className="absolute left-2 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground"/>
                                      <Input
                                          value={item.itemERPCode || ''}
                                          onChange={(e) => handleItemChange(index, 'itemERPCode', e.target.value)}
                                          placeholder="Enter ERP Code"
                                          className="pl-8"
                                      />
                                  </div>
                              </TableCell>
                              <TableCell className="text-center">{item.quantity}</TableCell>
                               <TableCell>
                                <Input type="number" value={item.netWeight || ''} onChange={(e) => handleItemChange(index, 'netWeight', Number(e.target.value))} placeholder="0.00"/>
                              </TableCell>
                              <TableCell>
                                <Input type="number" value={item.grossWeight || ''} onChange={(e) => handleItemChange(index, 'grossWeight', Number(e.target.value))} placeholder="0.00"/>
                              </TableCell>
                              <TableCell>
                                <div className="flex items-center gap-1">
                                    <Input type="number" value={item.length || ''} onChange={(e) => handleItemChange(index, 'length', Number(e.target.value))} placeholder="L" className="w-16"/>
                                    <span className="text-muted-foreground">x</span>
                                    <Input type="number" value={item.width || ''} onChange={(e) => handleItemChange(index, 'width', Number(e.target.value))} placeholder="W" className="w-16"/>
                                     <span className="text-muted-foreground">x</span>
                                    <Input type="number" value={item.height || ''} onChange={(e) => handleItemChange(index, 'height', Number(e.target.value))} placeholder="H" className="w-16"/>
                                </div>
                              </TableCell>
                          </TableRow>
                      ))}
                  </TableBody>
              </Table>
          </div>

            <Separator className="my-6" />
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {order.data.exportType === 'EGY Origin' && (
                    <Card>
                        <CardHeader>
                            <CardTitle className="flex items-center gap-2 text-lg"><Building className="h-5 w-5"/> Factory Details</CardTitle>
                        </CardHeader>
                        <CardContent className="space-y-4">
                            <div className="space-y-2">
                                <Label htmlFor="factoryName">Factory Name</Label>
                                <Input id="factoryName" value={factoryName} onChange={(e) => setFactoryName(e.target.value)} placeholder="Enter factory name"/>
                            </div>
                            <Separator />
                             <div>
                                <Label>Upload Factory Waiver</Label>
                                <p className="text-sm text-muted-foreground">Upload the signed waiver from the factory.</p>
                                <form ref={waiverFormRef} onSubmit={handleWaiverUpload} className="space-y-4 mt-2">
                                    <input type="hidden" name="orderId" value={order.id} />
                                    <input type="hidden" name="docType" value="Factory Waiver" />
                                    <input type="hidden" name="updateStatus" value="" />
                                    <div className="flex gap-2">
                                        <Input id="file-waiver" name="file" type="file" required className="flex-grow"/>
                                        <UploadSubmitButton isPending={isUploading}/>
                                    </div>
                                </form>
                                {factoryWaivers.length > 0 && (
                                    <div className="mt-4">
                                        <h4 className="font-semibold text-sm mb-2">Uploaded Waivers:</h4>
                                        <div className="rounded-md border">
                                            <Table>
                                                <TableBody>
                                                    {factoryWaivers.map(doc => (
                                                        <TableRow key={doc.id}>
                                                            <TableCell className="font-medium flex items-center gap-2">
                                                                <FileText className="h-4 w-4 text-muted-foreground"/> {doc.name}
                                                            </TableCell>
                                                            <TableCell className="text-right space-x-2">
                                                                <Button variant="outline" size="icon" onClick={() => handleViewWaiver(doc)}><Eye className="h-4 w-4" /></Button>
                                                                 <AlertDialog>
                                                                    <AlertDialogTrigger asChild>
                                                                        <Button variant="destructive" size="icon" disabled={isUploading}><Trash2 className="h-4 w-4" /></Button>
                                                                    </AlertDialogTrigger>
                                                                    <AlertDialogContent>
                                                                        <AlertDialogHeader>
                                                                            <AlertDialogTitle>Are you sure?</AlertDialogTitle>
                                                                            <AlertDialogDescription>
                                                                                This action cannot be undone. This will permanently delete the uploaded waiver: <br /><strong>{doc.name}</strong>
                                                                            </AlertDialogDescription>
                                                                        </AlertDialogHeader>
                                                                        <AlertDialogFooter>
                                                                            <AlertDialogCancel>Cancel</AlertDialogCancel>
                                                                            <AlertDialogAction onClick={() => handleDeleteWaiver(doc.id!)}>Delete</AlertDialogAction>
                                                                        </AlertDialogFooter>
                                                                    </AlertDialogContent>
                                                                </AlertDialog>
                                                            </TableCell>
                                                        </TableRow>
                                                    ))}
                                                </TableBody>
                                            </Table>
                                        </div>
                                    </div>
                                )}
                            </div>
                        </CardContent>
                    </Card>
                )}
            </div>

            <GeneratedDocsViewer docs={generatedSOs} />

        </CardContent>
        <CardFooter className="flex justify-between pt-4 border-t">
            <Button variant="outline" onClick={() => onNavigate('pi')}>
                <ChevronLeft className="mr-2 h-4 w-4" /> Previous: Proforma Invoice
            </Button>
            <Button onClick={() => onNavigate('workflow')} disabled={!isSOGenerated}>
                Next: Workflow & Final Docs <ChevronRight className="ml-2 h-4 w-4" />
            </Button>
        </CardFooter>
      </Card>

      <Dialog open={isPreviewOpen} onOpenChange={setIsPreviewOpen}>
          <DialogContent className="max-w-4xl h-[90vh]">
              <DialogHeader>
                  <DialogTitle>Sales Order Preview</DialogTitle>
                  <DialogDescription>
                    Review the sales order below. You can print, download, or save the revisions.
                  </DialogDescription>
              </DialogHeader>
              <div className="h-full overflow-auto border rounded-md bg-white dark:bg-gray-800">
                  {previewContent?.content ? (
                      <div dangerouslySetInnerHTML={{ __html: previewContent.content }} />
                  ) : (
                      <div className="flex items-center justify-center h-full"><p>No preview available.</p></div>
                  )}
              </div>
              <DialogFooter>
                  <Button variant="outline" onClick={handleExportPdf} disabled={!previewContent}>
                      <FileDown className="mr-2 h-4 w-4" /> Export as PDF
                  </Button>
                   <Button variant="outline" onClick={handlePrint} disabled={!previewContent}>
                      <Printer className="mr-2 h-4 w-4" /> Print
                  </Button>
                  <Button onClick={handleSaveChanges} disabled={isPending || !previewContent}>
                      {isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                      <Save className="mr-2 h-4 w-4" /> Save Sales Order
                  </Button>
              </DialogFooter>
          </DialogContent>
      </Dialog>
      
      <Dialog open={isViewerOpen} onOpenChange={setIsViewerOpen}>
        <DialogContent className="max-w-4xl h-[90vh] flex flex-col">
            <DialogHeader className="shrink-0">
                <DialogTitle>{viewingDoc?.name}</DialogTitle>
            </DialogHeader>
            <div className="flex-grow border rounded-md overflow-hidden">
                {viewingDoc && <iframe src={viewingDoc.url} className="w-full h-full border-0" title={viewingDoc.name}/>}
            </div>
        </DialogContent>
    </Dialog>
    </>
  );
}

