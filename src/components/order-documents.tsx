
"use client";

import { useState, useRef, useTransition } from 'react';
import Link from 'next/link';
import jsPDF from 'jspdf';
import {
  File as FileIcon,
  Upload,
  Loader2,
  FileText,
  FileBadge,
  FileKey2,
  Download,
  Eye,
  Trash2,
  Printer,
  Sparkles,
  CheckCircle,
  AlertTriangle,
  Lightbulb,
  Landmark,
  ShoppingCart
} from 'lucide-react';
import { assessOrderAction, uploadOrderDocumentAction, deleteGeneratedDocumentAction, deleteUploadedDocumentAction } from '@/app/actions';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
  } from "@/components/ui/dialog";
import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
    AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { useToast } from "@/hooks/use-toast";
import type { ExportOrderWithClient, GeneratedDocument, UploadedDocument } from "@/lib/types";
import { format } from 'date-fns';

interface OrderDocumentsProps {
  orderData: ExportOrderWithClient;
  onDataChange: (updatedOrder: ExportOrderWithClient) => void;
}

interface AssessmentReport {
    whatWentWell: string[];
    areasForImprovement: string[];
    overallSummary: string;
}

const docIcons: { [key: string]: React.ReactNode } = {
    'CR': <FileText className="h-5 w-5 text-muted-foreground" />,
    'VAT': <FileBadge className="h-5 w-5 text-muted-foreground" />,
    'Legalized Document': <FileKey2 className="h-5 w-5 text-muted-foreground" />,
    'Final Scan': <FileKey2 className="h-5 w-5 text-muted-foreground" />,
    'Proof of Payment': <FileKey2 className="h-5 w-5 text-muted-foreground" />,
    'Sales Order': <ShoppingCart className="h-5 w-5 text-muted-foreground" />,
    'Other': <FileKey2 className="h-5 w-5 text-muted-foreground" />,
};

function UploadSubmitButton({ isPending }: { isPending: boolean }) {
    return (
        <Button type="submit" disabled={isPending} className="w-full">
            {isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Upload className="mr-2 h-4 w-4" />}
            Upload
        </Button>
    )
}

export function OrderDocuments({ orderData, onDataChange }: OrderDocumentsProps) {
  const { toast } = useToast();
  const formRef = useRef<HTMLFormElement>(null);
  const [assessment, setAssessment] = useState<AssessmentReport | null>(null);
  const [isAssessing, setIsAssessing] = useState(false);
  const [isAssessmentDialogOpen, setAssessmentDialogOpen] = useState(false);
  const [isUploadPending, startUploadTransition] = useTransition();

  const handleFormSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const file = formData.get('file') as File;

    if (!file || file.size === 0) {
        toast({ variant: "destructive", title: "No file selected", description: "Please select a file to upload." });
        return;
    }
    
    startUploadTransition(async () => {
        const result = await uploadOrderDocumentAction(formData);
        if (result.success) {
            toast({ title: "Document Uploaded", description: `Successfully uploaded ${result.document?.name}.` });
            formRef.current?.reset();
        } else {
            toast({ variant: "destructive", title: "Upload Failed", description: result.message || "An unexpected error occurred." });
        }
    });
  }

  const handleAssessmentClick = async () => {
    setIsAssessing(true);
    setAssessmentDialogOpen(true);
    setAssessment(null);
    const result = await assessOrderAction(orderData.id);
    if (result.success && result.assessment) {
      setAssessment(result.assessment);
    } else {
      toast({
        variant: 'destructive',
        title: 'Assessment Failed',
        description: result.message || "An error occurred while generating the assessment."
      });
      setAssessmentDialogOpen(false);
    }
    setIsAssessing(false);
  }

  const handlePrintAssessment = () => {
    if (!assessment) return;

    const doc = new jsPDF();
    let y = 22; // Start position for text

    doc.setFontSize(18);
    doc.text('AI Order Assessment Report', 14, y);
    y += 10;
    doc.setLineWidth(0.5);
    doc.line(14, y, 196, y);
    y += 10;
    
    doc.setFontSize(12);
    doc.setFont('helvetica', 'bold');
    doc.text('Order Information', 14, y);
    y += 7;
    doc.setFont('helvetica', 'normal');
    doc.text(`Order Code: ${orderData.orderCode}`, 20, y);
    doc.text(`Client: ${orderData.clientName}`, 100, y);
    y += 7;
    doc.text(`Destination: ${orderData.destinationCountry}`, 20, y);
    doc.text(`Goods: ${orderData.goodsType}`, 100, y);
    y += 12;

    const addSection = (title: string, items: string[], icon: string) => {
        doc.setFontSize(14);
        doc.setFont('helvetica', 'bold');
        doc.text(`${icon} ${title}`, 14, y);
        y += 8;
        doc.setFontSize(10);
        doc.setFont('helvetica', 'normal');
        items.forEach(item => {
            const splitText = doc.splitTextToSize(`- ${item}`, 170);
            doc.text(splitText, 20, y);
            y += (splitText.length * 5) + 2;
            if (y > 270) { // Page break logic
                doc.addPage();
                y = 20;
            }
        });
        y += 5;
    };

    addSection('What Went Well', assessment.whatWentWell, '✓');
    addSection('Areas for Improvement', assessment.areasForImprovement, '!');
    
    doc.setFontSize(14);
    doc.setFont('helvetica', 'bold');
    doc.text('Overall Summary', 14, y);
    y += 8;
    doc.setFontSize(10);
    doc.setFont('helvetica', 'normal');
    const splitSummary = doc.splitTextToSize(assessment.overallSummary, 170);
    doc.text(splitSummary, 20, y);

    doc.save(`AI_Assessment_${orderData.orderCode}.pdf`);
  };

    const handleDownloadPdf = (doc: GeneratedDocument) => {
        const pdf = new jsPDF({
            orientation: 'p',
            unit: 'pt',
            format: 'a4',
        });
        
        pdf.html(doc.content, {
            callback: function (doc) {
                doc.save(doc.fileName);
            },
            margin: [40, 40, 40, 40],
            autoPaging: 'text',
            width: 515,
            windowWidth: 794
        });
    };

    const handleDownloadUploadedFile = (doc: UploadedDocument) => {
        // In a real app, this would be a link to doc.url.
        // For demonstration, we'll create a dummy file.
        const blob = new Blob([`This is a placeholder for the document "${doc.name}".`], { type: 'text/plain' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = doc.name;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
    };

    const handleDeleteGeneratedDocument = async (docId: number) => {
        const result = await deleteGeneratedDocumentAction(docId);
        if (result.success) {
            toast({ title: "Success", description: result.message });
        } else {
            toast({ variant: "destructive", title: "Error", description: result.message });
        }
    };
    
    const handleDeleteUploadedDocument = async (docId: string) => {
        const result = await deleteUploadedDocumentAction(docId);
        if (result.success) {
            toast({ title: "Success", description: result.message });
        } else {
            toast({ variant: "destructive", title: "Error", description: result.message });
        }
    }

  return (
    <>
    <div className="space-y-6 mt-4">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
            <div>
                <Card>
                    <CardHeader>
                        <CardTitle>Generated Document History</CardTitle>
                        <CardDescription>
                            All system-generated documents for this order.
                        </CardDescription>
                    </CardHeader>
                    <CardContent>
                        <Table>
                            <TableHeader>
                                <TableRow>
                                    <TableHead className="w-[40%]">Document Type</TableHead>
                                    <TableHead>Version</TableHead>
                                    <TableHead className="text-right">Actions</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {orderData.generatedDocuments && orderData.generatedDocuments.length > 0 ? (
                                    orderData.generatedDocuments.map((doc) => (
                                        <TableRow key={doc.id}>
                                            <TableCell className="font-medium flex items-center gap-2">
                                                {docIcons[doc.docType as keyof typeof docIcons] || <FileIcon className="h-5 w-5 text-muted-foreground" />}
                                                {doc.docType}
                                            </TableCell>
                                            <TableCell><Badge variant="secondary">{doc.versionType}</Badge></TableCell>
                                            <TableCell className="text-right flex items-center justify-end gap-2">
                                                <Dialog>
                                                    <DialogTrigger asChild>
                                                        <Button variant="outline" size="icon"><Eye className="h-4 w-4" /></Button>
                                                    </DialogTrigger>
                                                    <DialogContent className="max-w-4xl h-[90vh]">
                                                        <DialogHeader>
                                                            <DialogTitle>{doc.docType}</DialogTitle>
                                                            <DialogDescription>{doc.fileName}</DialogDescription>
                                                        </DialogHeader>
                                                        <div className="h-full overflow-auto border rounded-md p-4 bg-white dark:bg-gray-800">
                                                            <div className="prose prose-sm dark:prose-invert max-w-none" dangerouslySetInnerHTML={{ __html: doc.content }}/>
                                                        </div>
                                                    </DialogContent>
                                                </Dialog>
                                                <Button variant="outline" size="icon" onClick={() => handleDownloadPdf(doc)}><Download className="h-4 w-4" /></Button>
                                                <AlertDialog>
                                                    <AlertDialogTrigger asChild>
                                                        <Button variant="destructive" size="icon"><Trash2 className="h-4 w-4" /></Button>
                                                    </AlertDialogTrigger>
                                                    <AlertDialogContent>
                                                        <AlertDialogHeader>
                                                            <AlertDialogTitle>Are you sure?</AlertDialogTitle>
                                                            <AlertDialogDescription>
                                                                This action cannot be undone. This will permanently delete the document: <br /><strong>{doc.fileName}</strong>
                                                            </AlertDialogDescription>
                                                        </AlertDialogHeader>
                                                        <AlertDialogFooter>
                                                            <AlertDialogCancel>Cancel</AlertDialogCancel>
                                                            <AlertDialogAction onClick={() => handleDeleteGeneratedDocument(doc.id!)}>Delete</AlertDialogAction>
                                                        </AlertDialogFooter>
                                                    </AlertDialogContent>
                                                </AlertDialog>
                                            </TableCell>
                                        </TableRow>
                                    ))
                                ) : (
                                    <TableRow>
                                        <TableCell colSpan={3} className="h-24 text-center">
                                            No documents generated yet.
                                        </TableCell>
                                    </TableRow>
                                )}
                            </TableBody>
                        </Table>
                    </CardContent>
                </Card>

                <Card className="mt-6">
                    <CardHeader>
                        <CardTitle>Financial Documents</CardTitle>
                        <CardDescription>
                            All payment letters associated with this order.
                        </CardDescription>
                    </CardHeader>
                    <CardContent>
                        <Table>
                             <TableHeader>
                                <TableRow>
                                    <TableHead>Letter #</TableHead>
                                    <TableHead>Date</TableHead>
                                    <TableHead>Total</TableHead>
                                    <TableHead className="text-right">Actions</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {orderData.paymentLetters && orderData.paymentLetters.length > 0 ? (
                                    orderData.paymentLetters.map(letter => (
                                        <TableRow key={letter.id}>
                                            <TableCell className="font-mono">{letter.letterNumber}</TableCell>
                                            <TableCell>{format(new Date(letter.letterDate), 'PPP')}</TableCell>
                                            <TableCell>
                                                {letter.beneficiaries.reduce((acc, b) => acc + b.amount, 0).toLocaleString(undefined, {style: 'currency', currency: letter.beneficiaries[0]?.currency || 'USD'})}
                                            </TableCell>
                                            <TableCell className="text-right">
                                                <Button variant="outline" size="sm" asChild>
                                                    <Link href={`/payment-letters/print/${letter.id}`} target="_blank">
                                                        <Eye className="mr-2 h-4 w-4"/> View
                                                    </Link>
                                                </Button>
                                            </TableCell>
                                        </TableRow>
                                    ))
                                ) : (
                                     <TableRow>
                                        <TableCell colSpan={4} className="h-24 text-center">
                                            No payment letters for this order.
                                        </TableCell>
                                    </TableRow>
                                )}
                            </TableBody>
                        </Table>
                    </CardContent>
                </Card>
            </div>

            <Card>
                <CardHeader>
                    <CardTitle>Uploaded Final Documents</CardTitle>
                    <CardDescription>
                        All manually uploaded documents for this order.
                    </CardDescription>
                </CardHeader>
                <CardContent>
                    <form ref={formRef} onSubmit={handleFormSubmit} className="space-y-4 mb-4">
                        <input type="hidden" name="orderId" value={orderData.id} />
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-end">
                            <div className="space-y-2">
                                <Label htmlFor="docType">Document Type</Label>
                                <Select name="docType" required defaultValue="Other">
                                    <SelectTrigger id="docType">
                                        <SelectValue placeholder="Select type..." />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="Final Scan">Final Scan</SelectItem>
                                        <SelectItem value="Legalized Document">Legalized Document</SelectItem>
                                        <SelectItem value="Proof of Payment">Proof of Payment</SelectItem>
                                        <SelectItem value="Other">Other</SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>
                            <div className="space-y-2">
                                <Label htmlFor="file">File Upload</Label>
                                <Input id="file" name="file" type="file" required />
                            </div>
                        </div>
                        <UploadSubmitButton isPending={isUploadPending} />
                    </form>
                    <Table>
                        <TableHeader>
                            <TableRow>
                                <TableHead className="w-[40%]">Document Name</TableHead>
                                <TableHead>Type</TableHead>
                                <TableHead className="text-right">Actions</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {orderData.uploadedDocuments && orderData.uploadedDocuments.length > 0 ? (
                                orderData.uploadedDocuments.map((doc) => (
                                    <TableRow key={doc.id}>
                                        <TableCell className="font-medium flex items-center gap-3">
                                            {docIcons[doc.type as keyof typeof docIcons] || <FileIcon className="h-5 w-5 text-muted-foreground" />}
                                            <span>{doc.name}</span>
                                        </TableCell>
                                        <TableCell><Badge variant="secondary">{doc.type}</Badge></TableCell>
                                        <TableCell className="text-right flex items-center justify-end gap-2">
                                             <Button variant="outline" size="icon" onClick={() => handleDownloadUploadedFile(doc)}><Eye className="h-4 w-4" /></Button>
                                            <AlertDialog>
                                                <AlertDialogTrigger asChild>
                                                    <Button variant="destructive" size="icon"><Trash2 className="h-4 w-4" /></Button>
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
                                                        <AlertDialogAction onClick={() => handleDeleteUploadedDocument(doc.id!)}>Delete</AlertDialogAction>
                                                    </AlertDialogFooter>
                                                </AlertDialogContent>
                                            </AlertDialog>
                                        </TableCell>
                                    </TableRow>
                                ))
                            ) : (
                                <TableRow>
                                    <TableCell colSpan={3} className="h-24 text-center">
                                        No documents uploaded yet.
                                    </TableCell>
                                </TableRow>
                            )}
                        </TableBody>
                    </Table>
                </CardContent>
            </Card>
        </div>

        {orderData.status === 'Completed' && (
            <Card className="mt-6">
                <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                        <Sparkles className="h-5 w-5 text-primary" />
                        AI Post-Shipment Assessment
                    </CardTitle>
                    <CardDescription>
                        Get an AI-powered summary of this order's lifecycle to identify successes and areas for improvement.
                    </CardDescription>
                </CardHeader>
                <CardContent>
                    <Button onClick={handleAssessmentClick} disabled={isAssessing}>
                        {isAssessing ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Sparkles className="mr-2 h-4 w-4" />}
                        Assess This Order
                    </Button>
                </CardContent>
            </Card>
        )}
    </div>

    <Dialog open={isAssessmentDialogOpen} onOpenChange={setAssessmentDialogOpen}>
        <DialogContent className="sm:max-w-2xl">
            <DialogHeader>
                <DialogTitle className="flex items-center gap-2 font-headline">
                    <Sparkles className="h-6 w-6 text-primary"/>
                    AI Assessment Report: {orderData.orderCode}
                </DialogTitle>
                <DialogDescription>
                    An analysis of the completed order lifecycle.
                </DialogDescription>
            </DialogHeader>
            {isAssessing && !assessment ? (
                <div className="flex flex-col items-center justify-center h-64 gap-4">
                    <Loader2 className="h-10 w-10 animate-spin text-primary" />
                    <p className="text-muted-foreground">Analyzing order data...</p>
                </div>
            ) : assessment ? (
                <div className="space-y-6 py-4 max-h-[60vh] overflow-y-auto pr-4">
                    <div className="p-4 rounded-lg bg-muted border">
                        <h3 className="font-semibold text-foreground mb-2 flex items-center gap-2"><Lightbulb className="h-5 w-5 text-blue-500"/>Overall Summary</h3>
                        <p className="text-sm text-muted-foreground">{assessment.overallSummary}</p>
                    </div>
                    <div className="space-y-4">
                        <div>
                            <h3 className="font-semibold text-foreground mb-3 flex items-center gap-2"><CheckCircle className="h-5 w-5 text-green-500"/>What Went Well</h3>
                            <ul className="space-y-2 list-inside">
                                {assessment.whatWentWell.map((point, i) => (
                                    <li key={i} className="flex items-start gap-2 p-2 bg-green-500/10 rounded-md text-sm">
                                        <CheckCircle className="h-4 w-4 mt-0.5 text-green-600 shrink-0"/>
                                        <span>{point}</span>
                                    </li>
                                ))}
                            </ul>
                        </div>
                        <div>
                            <h3 className="font-semibold text-foreground mb-3 flex items-center gap-2"><AlertTriangle className="h-5 w-5 text-yellow-500"/>Areas for Improvement</h3>
                             <ul className="space-y-2 list-inside">
                                {assessment.areasForImprovement.map((point, i) => (
                                    <li key={i} className="flex items-start gap-2 p-2 bg-yellow-500/10 rounded-md text-sm">
                                        <AlertTriangle className="h-4 w-4 mt-0.5 text-yellow-600 shrink-0"/>
                                        <span>{point}</span>
                                    </li>
                                ))}
                            </ul>
                        </div>
                    </div>
                </div>
            ) : null}
            <DialogFooter>
                <Button variant="outline" onClick={() => setAssessmentDialogOpen(false)}>Close</Button>
                <Button onClick={handlePrintAssessment} disabled={!assessment}>
                    <Printer className="mr-2 h-4 w-4"/>
                    Print Report
                </Button>
            </DialogFooter>
        </DialogContent>
    </Dialog>
    </>
  );
}
