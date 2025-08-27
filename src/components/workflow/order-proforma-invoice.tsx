

"use client"

import { useTransition, useRef, useState, useEffect } from 'react';
import jsPDF from 'jspdf';
import { useFormStatus } from 'react-dom';
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useToast } from "@/hooks/use-toast";
import { Loader2, FileKey, Eye, Printer, Upload, CheckCircle, RefreshCcw, Landmark, Save, FileText, Trash2, ChevronLeft, ChevronRight } from 'lucide-react';
import type { ExportOrderWithClient, CompanySettings, GeneratedDocument, UploadedDocument } from '@/lib/types';
import { generateProformaInvoicePreviewAction, uploadOrderDocumentAction, saveProformaInvoiceAction, deleteUploadedDocumentAction } from '@/app/actions';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogFooter } from '../ui/dialog';
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../ui/select';
import { Separator } from '../ui/separator';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../ui/table';
import { Badge } from '../ui/badge';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from '../ui/alert-dialog';

function UploadSubmitButton({ isPending, disabled }: { isPending: boolean, disabled?: boolean }) {
    return (
        <Button type="submit" disabled={isPending || disabled} className="w-full">
            {isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Upload className="mr-2 h-4 w-4" />}
            Upload
        </Button>
    )
}

function ProofOfPaymentUpload({ orderId, disabled, proofsOfPayment }: { orderId: string, disabled: boolean, proofsOfPayment: UploadedDocument[] }) {
    const { toast } = useToast();
    const formRef = useRef<HTMLFormElement>(null);
    const [isUploading, startUploadTransition] = useTransition();
    const [isViewerOpen, setIsViewerOpen] = useState(false);
    const [viewingDoc, setViewingDoc] = useState<UploadedDocument | null>(null);

    const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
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
                toast({ title: "Upload Succeeded", description: result.message });
                formRef.current?.reset();
            } else {
                toast({ variant: "destructive", title: "Upload Failed", description: result.message });
            }
        });
    };

    const handleDelete = async (docId: string) => {
        startUploadTransition(async () => {
            const result = await deleteUploadedDocumentAction(docId);
            if (result.success) {
                toast({ title: "Success", description: result.message });
            } else {
                toast({ variant: "destructive", title: "Error", description: result.message });
            }
        });
    };

    const handleView = (doc: UploadedDocument) => {
        setViewingDoc(doc);
        setIsViewerOpen(true);
    };

    return (
        <>
            <div>
                <h3 className="text-lg font-semibold">Step 2: Upload Proof of Payment</h3>
                <p className="text-sm text-muted-foreground mb-4">Upload the client's payment confirmation (e.g., SWIFT copy) to move the order to "Payment Received". You can upload multiple files.</p>
                <form ref={formRef} onSubmit={handleSubmit} className="space-y-4">
                    <input type="hidden" name="orderId" value={orderId} />
                    <input type="hidden" name="docType" value="Proof of Payment" />
                    <input type="hidden" name="updateStatus" value="Payment Received" />
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-end">
                        <div className="sm:col-span-2">
                            <Label htmlFor="file-pop" className="sr-only">File</Label>
                            <Input id="file-pop" name="file" type="file" required disabled={disabled || isUploading} />
                        </div>
                        <div>
                            <UploadSubmitButton isPending={isUploading} disabled={disabled} />
                        </div>
                    </div>
                </form>

                {proofsOfPayment.length > 0 && (
                    <div className="mt-6">
                        <h4 className="font-semibold mb-2">Uploaded Proofs of Payment</h4>
                         <div className="rounded-md border">
                            <Table>
                                <TableHeader>
                                    <TableRow>
                                        <TableHead>File Name</TableHead>
                                        <TableHead>Uploaded On</TableHead>
                                        <TableHead className="text-right">Actions</TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {proofsOfPayment.map(doc => (
                                        <TableRow key={doc.id}>
                                            <TableCell className="font-medium flex items-center gap-2">
                                                <FileText className="h-4 w-4 text-muted-foreground"/>
                                                {doc.name}
                                            </TableCell>
                                            <TableCell>
                                                <Badge variant="secondary">{doc.uploadedAt}</Badge>
                                            </TableCell>
                                            <TableCell className="text-right space-x-2">
                                                <Button variant="outline" size="icon" onClick={() => handleView(doc)}>
                                                    <Eye className="h-4 w-4" />
                                                </Button>
                                                 <AlertDialog>
                                                    <AlertDialogTrigger asChild>
                                                        <Button variant="destructive" size="icon" disabled={isUploading}><Trash2 className="h-4 w-4" /></Button>
                                                    </AlertDialogTrigger>
                                                    <AlertDialogContent>
                                                        <AlertDialogHeader>
                                                            <AlertDialogTitle>Are you sure?</AlertDialogTitle>
                                                            <AlertDialogDescription>
                                                                This action cannot be undone. This will permanently delete the uploaded document: <br /><strong>{doc.name}</strong>
                                                            </AlertDialogDescription>
                                                        </AlertDialogHeader>
                                                        <AlertDialogFooter>
                                                            <AlertDialogCancel>Cancel</AlertDialogCancel>
                                                            <AlertDialogAction onClick={() => handleDelete(doc.id!)}>Delete</AlertDialogAction>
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
        const pdf = new jsPDF({ orientation: 'p', unit: 'pt', format: 'a4' });
        pdf.html(doc.content, {
            callback: (docToSave) => docToSave.save(doc.fileName),
            margin: [0, 0, 0, 0], 
            autoPaging: 'text',
            html2canvas: { scale: 0.75 }
        });
    };

    if (docs.length === 0) return null;

    return (
        <>
            <div className="mt-6 pt-6 border-t">
                <h3 className="text-lg font-semibold mb-2">Generated Proforma Invoices</h3>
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

export function OrderProformaInvoice({ order, settings, onDataChange, onNavigate }: {order: ExportOrderWithClient, settings: CompanySettings, onDataChange: (order: ExportOrderWithClient) => void, onNavigate: (tab: string) => void}) {
    const { toast } = useToast();
    const [piNumber, setPiNumber] = useState(order.data.proformaInvoiceNumber || `PI-${order.orderCode}`);
    const [selectedBankId, setSelectedBankId] = useState(order.data.bankAccountId || '');
    const [previewPI, setPreviewPI] = useState<GeneratedDocument | null>(null);
    const [isPreviewOpen, setIsPreviewOpen] = useState(false);
    
    const [isGenerating, startGeneratingTransition] = useTransition();
    const [isSaving, startSavingTransition] = useTransition();

    const hasPIGenerated = order.status === 'PI Generated' || order.status === 'Payment Received' || order.status === 'SO Generated' || order.status === 'Completed';
    const isPaymentComplete = order.status === 'Payment Received' || order.status === 'SO Generated' || order.status === 'Completed';
    const proofsOfPayment = order.uploadedDocuments.filter(doc => doc.type === 'Proof of Payment');
    const generatedPIs = order.generatedDocuments.filter(doc => doc.docType === 'Proforma Invoice');

    const handleGeneratePIPreview = async () => {
        if (!piNumber) {
            toast({ variant: 'destructive', title: 'PI Number required' });
            return;
        }
        if (!selectedBankId) {
            toast({ variant: 'destructive', title: 'Bank Account required', description: 'Please select a bank account for the PI.' });
            return;
        }

        startGeneratingTransition(async () => {
            const result = await generateProformaInvoicePreviewAction(order.id, piNumber, selectedBankId);
            if (result.success && result.document) {
                toast({ title: 'Preview Generated', description: 'Review the PI below and save when ready.' });
                setPreviewPI(result.document);
                setIsPreviewOpen(true);
            } else {
                toast({ variant: 'destructive', title: 'Generation Failed', description: result.message });
            }
        });
    }

    const handleSavePI = async () => {
        if (!previewPI || !piNumber || !selectedBankId) {
            toast({ variant: 'destructive', title: 'Save Failed', description: 'No PI data to save.' });
            return;
        }

        startSavingTransition(async () => {
            const result = await saveProformaInvoiceAction(order.id, piNumber, selectedBankId, previewPI);
            if(result.success) {
                toast({ title: 'Proforma Invoice Saved', description: result.message });
                setIsPreviewOpen(false);
                setPreviewPI(null);
            } else {
                toast({ variant: 'destructive', title: 'Save Failed', description: result.message });
            }
        });
    }

    const handleDownloadPdf = () => {
        if (!previewPI) return;
        const doc = new jsPDF({ orientation: 'p', unit: 'pt', format: 'a4' });
        doc.html(previewPI.content, {
            callback: (doc) => doc.save(previewPI.fileName),
            margin: [0, 0, 0, 0], 
            autoPaging: 'text',
            html2canvas: { scale: 0.75 }
        });
    };

    return (
        <>
            <Card className="mt-4">
                <CardHeader>
                    <CardTitle>Proforma Invoice (PI)</CardTitle>
                    <CardDescription>
                        Generate the Proforma Invoice and upload the client's proof of payment to proceed.
                    </CardDescription>
                </CardHeader>
                <CardContent className="space-y-6">
                    {isPaymentComplete ? (
                         <Alert variant="default" className="border-green-500 bg-green-500/10 text-green-700">
                            <CheckCircle className="h-4 w-4 !text-green-500" />
                            <AlertTitle>Payment Confirmed</AlertTitle>
                            <AlertDescription>
                                Proof of payment has been uploaded. You can now proceed to the Sales Order tab.
                            </AlertDescription>
                        </Alert>
                    ) : (
                         <Alert>
                            <FileKey className="h-4 w-4" />
                            <AlertTitle>Next Steps</AlertTitle>
                            <AlertDescription>
                                1. Select the bank account and generate the Proforma Invoice. <br />
                                2. Once payment is made, upload the proof of payment (e.g., SWIFT copy) below.
                            </AlertDescription>
                        </Alert>
                    )}
                   
                    <div>
                        <h3 className="text-lg font-semibold">Step 1: Generate Proforma Invoice</h3>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-end mt-2">
                            <div className="space-y-2">
                                <Label htmlFor="piNumber">Proforma Invoice Number</Label>
                                <Input 
                                    id="piNumber"
                                    value={piNumber} 
                                    onChange={e => setPiNumber(e.target.value)} 
                                    disabled={isGenerating}
                                />
                            </div>
                            <div className="space-y-2">
                                <Label htmlFor="bankAccount">Bank Account (Mandatory)</Label>
                                <Select value={selectedBankId} onValueChange={setSelectedBankId} disabled={isGenerating}>
                                    <SelectTrigger id="bankAccount">
                                        <SelectValue placeholder="Select a bank account..." />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {(settings.bankAccounts || []).map(account => (
                                            <SelectItem key={account.id} value={account.id}>
                                                <Landmark className="inline-block mr-2 h-4 w-4" /> {account.bankName} ({account.currency})
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>
                        </div>
                        <div className="flex justify-end mt-4">
                            <Button onClick={handleGeneratePIPreview} disabled={isGenerating || !piNumber || !selectedBankId}>
                                {isGenerating && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                                {hasPIGenerated ? <RefreshCcw className="mr-2 h-4 w-4"/> : <FileKey className="mr-2 h-4 w-4" />}
                                {hasPIGenerated ? 'Generate Revised PI' : 'Generate Proforma Invoice'}
                            </Button>
                        </div>
                    </div>

                    <GeneratedDocsViewer docs={generatedPIs} />

                    <Separator className="my-8" />
                    
                    <ProofOfPaymentUpload orderId={order.id} disabled={!hasPIGenerated} proofsOfPayment={proofsOfPayment} />

                </CardContent>
                <CardFooter className="flex justify-between pt-4 border-t">
                    <Button variant="outline" onClick={() => onNavigate('quotation')}>
                        <ChevronLeft className="mr-2 h-4 w-4" /> Previous: Quotation
                    </Button>
                    <Button onClick={() => onNavigate('sales-order')} disabled={!isPaymentComplete}>
                        Next: Sales Order <ChevronRight className="ml-2 h-4 w-4" />
                    </Button>
                </CardFooter>
            </Card>

            <Dialog open={isPreviewOpen} onOpenChange={setIsPreviewOpen}>
                <DialogContent className="max-w-4xl h-[90vh]">
                    <DialogHeader>
                        <DialogTitle>{previewPI?.docType}</DialogTitle>
                        <DialogDescription>{previewPI?.fileName}</DialogDescription>
                    </DialogHeader>
                    <div className="h-full overflow-auto border rounded-md bg-white dark:bg-gray-800">
                        {isGenerating && !previewPI ? (
                            <div className="flex items-center justify-center h-full">
                                <Loader2 className="h-8 w-8 animate-spin text-primary" />
                                <p className="ml-4 text-lg">Generating preview...</p>
                            </div>
                        ) : previewPI ? (
                            <div dangerouslySetInnerHTML={{ __html: previewPI.content }} />
                        ) : (
                            <div className="flex items-center justify-center h-full"><p>No preview available.</p></div>
                        )}
                    </div>
                    <DialogFooter>
                        <Button variant="outline" onClick={handleDownloadPdf} disabled={!previewPI}>
                            <Printer className="mr-2 h-4 w-4"/> Download as PDF
                        </Button>
                        <Button onClick={handleSavePI} disabled={!previewPI || isSaving}>
                            {isSaving && <Loader2 className="mr-2 h-4 w-4 animate-spin"/>}
                            <Save className="mr-2 h-4 w-4"/> Save Proforma Invoice
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </>
    );
}
