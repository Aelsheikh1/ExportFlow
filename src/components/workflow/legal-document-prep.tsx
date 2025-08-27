
"use client"

import { useState, useTransition } from 'react';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useToast } from "@/hooks/use-toast";
import { Info, Loader2, Sparkles, FileText, Package, Files, Save, Replace, ClipboardCheck, FileArchive, Calendar as CalendarIcon } from 'lucide-react';
import type { ExportOrderWithClient, OrderItem, GeneratedDocument } from '@/lib/types';
import { getHsCodeDetailsAction, generateDocumentSampleAction, updateOrderDataAction, saveFinalDocumentsAction, sendEmailAction } from '@/app/actions';
import { countries } from '@/lib/countries';
import { Input } from '../ui/input';
import { format } from 'date-fns';
import { Popover, PopoverContent, PopoverTrigger } from '../ui/popover';
import { Calendar } from '../ui/calendar';
import { cn } from '@/lib/utils';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '../ui/tooltip';
import { Textarea } from '../ui/textarea';

const legalDocsSchema = z.object({
    expoOrderNumber: z.string().min(1, "Invoice Number is required for legal documents."),
    electronicInvoiceNumber: z.string().optional(),
    countryOfOrigin: z.string().optional(),
    importDeclarationNumber: z.string().optional(),
    importPoNumber: z.string().optional(),
    supplierName: z.string().optional(),
    acidNumber: z.string().optional(),
    legalAffairsSubmissionDate: z.date().optional(),
    legalizationCompletionDate: z.date().optional(),
    cooType: z.enum(['Broker - Local', 'Legal - Foreign', 'Not Applicable']).optional(),
    finalDocumentsSentToClientDate: z.date().optional(),
    legalDocsRemarks: z.string().optional(),
}).superRefine((data, ctx) => {
    if (data.countryOfOrigin === undefined) {
         ctx.addIssue({ code: "custom", message: "Country of Origin is required for re-exports", path: ["countryOfOrigin"] });
    }
});

type LegalDocsFormValues = z.infer<typeof legalDocsSchema>;

interface LegalDocumentPrepProps {
    order: ExportOrderWithClient;
    onDataChange: (data: Partial<ExportOrderWithClient['data']>) => void;
    onAddToCalendar: (date: Date | undefined, title: string) => void;
}

interface PreviewContent {
    invoice: string;
    coo: string;
    packingList: string;
}

export function LegalDocumentPrep({ order, onDataChange, onAddToCalendar }: LegalDocumentPrepProps) {
    const { toast } = useToast();
    const [items, setItems] = useState<OrderItem[]>(order.data.items || []);
    const [isLoading, setIsLoading] = useState(false);
    const [isGenerating, setIsGenerating] = useState(false);
    const [isSaving, startSavingTransition] = useTransition();
    
    // State for the new Final Docs Dialog
    const [isFinalDocsDialogOpen, setFinalDocsDialogOpen] = useState(false);
    const [finalDocsPreview, setFinalDocsPreview] = useState<GeneratedDocument[] | null>(null);
    const [isGeneratingFinal, startGeneratingFinalTransition] = useTransition();
    const [isSavingFinal, startSavingFinalTransition] = useTransition();

    const form = useForm<LegalDocsFormValues>({
        resolver: zodResolver(legalDocsSchema),
        defaultValues: {
            expoOrderNumber: order.data.expoOrderNumber || '',
            electronicInvoiceNumber: order.data.electronicInvoiceNumber || '',
            countryOfOrigin: order.data.countryOfOrigin || '',
            importDeclarationNumber: order.data.importDeclarationNumber || '',
            importPoNumber: order.data.importPoNumber || '',
            supplierName: order.data.supplierName || '',
            acidNumber: order.data.acidNumber || '',
            legalAffairsSubmissionDate: order.data.legalAffairsSubmissionDate ? new Date(order.data.legalAffairsSubmissionDate) : undefined,
            legalizationCompletionDate: order.data.legalizationCompletionDate ? new Date(order.data.legalizationCompletionDate) : undefined,
            cooType: order.data.cooType || 'Not Applicable',
            finalDocumentsSentToClientDate: order.data.finalDocumentsSentToClientDate ? new Date(order.data.finalDocumentsSentToClientDate) : undefined,
            legalDocsRemarks: order.data.legalDocsRemarks || '',
        },
    });
    
    const [isPreviewOpen, setIsPreviewOpen] = useState(false);
    const [previewContent, setPreviewContent] = useState<PreviewContent | null>(null);
    
    const handleItemChange = (index: number, field: keyof OrderItem, value: string) => {
        const newItems = [...items];
        (newItems[index] as any)[field] = value;
        setItems(newItems);
    }

    const handleFetchHsCode = async (index: number) => {
        const hsCode = items[index].hsCode;
        if (!hsCode) {
            toast({ variant: 'destructive', title: 'HS Code required', description: 'Please enter an HS Code before fetching details.' });
            return;
        }

        setIsLoading(true);
        const result = await getHsCodeDetailsAction(hsCode);
        if (result.success && result.description) {
            handleItemChange(index, 'arabicDescription', result.description);
            toast({ title: 'Success', description: 'Arabic description fetched successfully.' });
        } else {
            toast({ variant: 'destructive', title: 'Fetch Failed', description: result.message });
        }
        setIsLoading(false);
    };

    const handleSaveChanges = async (values: LegalDocsFormValues) => {
        const dataToSave = { 
            items, 
            ...values,
            hsCodes: items.map(i => i.hsCode).join(', '), // Save concatenated HS codes
            legalAffairsSubmissionDate: values.legalAffairsSubmissionDate ? format(values.legalAffairsSubmissionDate, 'yyyy-MM-dd HH:mm:ss') : undefined,
            legalizationCompletionDate: values.legalizationCompletionDate ? format(values.legalizationCompletionDate, 'yyyy-MM-dd HH:mm:ss') : undefined,
            finalDocumentsSentToClientDate: values.finalDocumentsSentToClientDate ? format(values.finalDocumentsSentToClientDate, 'yyyy-MM-dd HH:mm:ss') : undefined,
        };
        startSavingTransition(async () => {
            const result = await updateOrderDataAction(order.id, dataToSave);
            if (result.success) {
                toast({ title: "Success", description: "Item and origin details saved." });
                onDataChange(dataToSave);
            } else {
                toast({ variant: "destructive", title: "Error", description: result.message });
            }
        });
        return dataToSave;
    }

    const handleGenerateSamples = async (values: LegalDocsFormValues) => {
        if (order.data.exportType === 'Non-EGY Origin' && !values.countryOfOrigin) {
            toast({
                variant: 'destructive',
                title: 'Country of Origin Required',
                description: 'Please select the country of origin for the re-exported goods.',
            });
            return;
        }
        // First, save any pending changes
        const dataToSave = await handleSaveChanges(values);

        setIsGenerating(true);
        setPreviewContent(null);
        setIsPreviewOpen(true);

        try {
            const [invoiceRes, plRes, cooRes] = await Promise.all([
                generateDocumentSampleAction(order.id, 'Commercial Invoice', items, dataToSave.countryOfOrigin),
                generateDocumentSampleAction(order.id, 'Packing List', items, dataToSave.countryOfOrigin),
                generateDocumentSampleAction(order.id, 'Certificate of Origin', items, dataToSave.countryOfOrigin)
            ]);
            
            if (invoiceRes.success && cooRes.success && plRes.success) {
                 setPreviewContent({
                    invoice: invoiceRes.content || '',
                    packingList: plRes.content || '',
                    coo: cooRes.content || '',
                 });
            } else {
                throw new Error(invoiceRes.message || cooRes.message || plRes.message || 'An unknown error occurred during generation.');
            }

        } catch (error) {
            setIsPreviewOpen(false);
            toast({
                variant: 'destructive',
                title: 'Generation Failed',
                description: error instanceof Error ? error.message : 'Could not generate document samples.',
            });
        } finally {
            setIsGenerating(false);
        }
    };
    
    const handleGenerateFinalDocs = () => {
        startGeneratingFinalTransition(async () => {
            setFinalDocsPreview(null);
            setFinalDocsDialogOpen(true);
            try {
                const [invoiceRes, packingListRes] = await Promise.all([
                    generateDocumentSampleAction(order.id, 'Commercial Invoice', items, form.getValues('countryOfOrigin')),
                    generateDocumentSampleAction(order.id, 'Packing List', items, form.getValues('countryOfOrigin'))
                ]);
    
                if (invoiceRes.success && packingListRes.success) {
                    const invoiceDoc: GeneratedDocument = {
                        fileName: `${order.orderCode}_CommercialInvoice_Final_${format(new Date(), "yyyy-MM-dd")}.pdf`,
                        docType: 'Commercial Invoice',
                        content: invoiceRes.content || '',
                        versionType: 'Final'
                    };
                    const packingListDoc: GeneratedDocument = {
                        fileName: `${order.orderCode}_PackingList_Final_${format(new Date(), "yyyy-MM-dd")}.pdf`,
                        docType: 'Packing List',
                        content: packingListRes.content || '',
                        versionType: 'Final'
                    };
                    setFinalDocsPreview([invoiceDoc, packingListDoc]);
                } else {
                    throw new Error(invoiceRes.message || packingListRes.message || 'Error generating final documents.');
                }
            } catch (error) {
                setFinalDocsDialogOpen(false);
                toast({
                    variant: 'destructive',
                    title: 'Generation Failed',
                    description: error instanceof Error ? error.message : "An unexpected error occurred."
                });
            }
        });
    };

    const handleSaveFinalDocs = () => {
        if (!finalDocsPreview) {
            toast({ variant: 'destructive', title: "No documents to save." });
            return;
        }
        startSavingFinalTransition(async () => {
            const result = await saveFinalDocumentsAction(order.id, finalDocsPreview);
            if (result.success) {
                toast({ title: 'Final Documents Saved', description: result.message });
                setFinalDocsDialogOpen(false);
            } else {
                toast({ variant: 'destructive', title: 'Save Failed', description: result.message });
            }
        });
    }

    const getLegalizationBody = () => {
        switch (order.data.exportType) {
            case 'EGY Origin':
            case 'Mixed (EGY & Non-EGY)':
                return 'Arab League Association';
            case 'Non-EGY Origin':
            case 'Direct Sale':
                return 'Chamber of Commerce';
            default:
                return 'Not determined';
        }
    };
    
    const DateField = ({ name, label }: { name: keyof LegalDocsFormValues, label: string }) => (
        <div className="space-y-2">
            <Label>{label}</Label>
            <div className="flex items-center gap-2">
                <Controller
                    control={form.control}
                    name={name as any}
                    render={({ field }) => (
                        <Popover>
                            <PopoverTrigger asChild>
                                <Button
                                    variant={"outline"}
                                    className={cn("w-full justify-start text-left font-normal", !field.value && "text-muted-foreground")}
                                >
                                    <CalendarIcon className="mr-2 h-4 w-4" />
                                    {field.value ? format(field.value, "PPP") : <span>Pick a date</span>}
                                </Button>
                            </PopoverTrigger>
                            <PopoverContent className="w-auto p-0">
                                <Calendar mode="single" selected={field.value} onSelect={field.onChange} initialFocus />
                            </PopoverContent>
                        </Popover>
                    )}
                />
                 <TooltipProvider>
                    <Tooltip>
                        <TooltipTrigger asChild>
                            <Button type="button" size="icon" variant="secondary" onClick={() => onAddToCalendar(form.watch(name) as Date, label)} disabled={!form.watch(name)}>
                                <CalendarIcon className="h-4 w-4" />
                            </Button>
                        </TooltipTrigger>
                        <TooltipContent><p>Add to Calendar</p></TooltipContent>
                    </Tooltip>
                </TooltipProvider>
            </div>
        </div>
    );
    
    const handleSubmitToLegal = async () => {
        if (!previewContent) {
            toast({ variant: 'destructive', title: "Generate Samples First", description: "Please generate document samples before submitting." });
            return;
        }

        const emailHtml = `
            <h1>Legal Document Review Request</h1>
            <p>Please review the attached document samples for order: <strong>${order.orderCode}</strong></p>
            <p><strong>Client:</strong> ${order.clientName}</p>
            <p><strong>Destination:</strong> ${order.destinationCountry}</p>
            <hr>
            <h2>Commercial Invoice Sample</h2>
            ${previewContent.invoice}
            <hr>
            <h2>Packing List Sample</h2>
            ${previewContent.packingList}
            <hr>
            <h2>Certificate of Origin Sample</h2>
            ${previewContent.coo}
        `;
        
        startSavingTransition(async () => {
            const emailResult = await sendEmailAction({
                subject: `Legal Review Required for Order: ${order.orderCode}`,
                htmlBody: emailHtml,
            });

            if (emailResult.success) {
                const submissionDate = new Date();
                const submissionDateString = format(submissionDate, 'yyyy-MM-dd HH:mm:ss');
                const dataUpdateResult = await updateOrderDataAction(order.id, { legalAffairsSubmissionDate: submissionDateString });
                
                if(dataUpdateResult.success) {
                    form.setValue('legalAffairsSubmissionDate', submissionDate);
                    toast({
                        title: "Submitted for Legal Review",
                        description: "The document samples have been sent and the submission date has been recorded.",
                    });
                    onDataChange({ legalAffairsSubmissionDate: submissionDateString });
                } else {
                     toast({
                        variant: 'destructive',
                        title: 'Date Record Failed',
                        description: 'Email was sent, but failed to record the submission date. Please set it manually.',
                    });
                }
            } else {
                toast({
                    variant: "destructive",
                    title: "Submission Failed",
                    description: emailResult.message,
                });
            }
        });
    };

    return (
        <>
        <Card>
            <CardContent className="space-y-6 pt-6">
                <Alert>
                    <Info className="h-4 w-4" />
                    <AlertTitle>Legalization Requirements</AlertTitle>
                    <AlertDescription>
                        Based on the export type (<strong>{order.data.exportType}</strong>), the required legalization body is the <strong>{getLegalizationBody()}</strong>.
                    </AlertDescription>
                </Alert>

                <form className="space-y-6" onSubmit={e => e.preventDefault()}>
                    <Card>
                        <CardHeader>
                            <CardTitle className="flex items-center gap-2"><FileText className="h-5 w-5"/> Document & Milestone Details</CardTitle>
                            <CardDescription>Provide the necessary details for the legal and documentation process.</CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-4">
                            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                                <div>
                                    <Label htmlFor="expoOrderNumber">Invoice Number</Label>
                                    <Input id="expoOrderNumber" {...form.register('expoOrderNumber')} className="mt-2"/>
                                    {form.formState.errors.expoOrderNumber && <p className="text-sm font-medium text-destructive mt-1">{form.formState.errors.expoOrderNumber.message}</p>}
                                </div>
                                <div>
                                    <Label htmlFor="electronicInvoiceNumber">Electronic Invoice No. (Optional)</Label>
                                    <Input id="electronicInvoiceNumber" {...form.register('electronicInvoiceNumber')} className="mt-2"/>
                                </div>
                                 <div>
                                    <Label htmlFor="acidNumber">ACID Number</Label>
                                    <Input id="acidNumber" {...form.register('acidNumber')} className="mt-2"/>
                                </div>
                            </div>
                            {order.data.exportType === 'Non-EGY Origin' && (
                                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-4 border-t">
                                    <div>
                                        <Label htmlFor="country-of-origin">Overall Country of Origin</Label>
                                        <Controller control={form.control} name="countryOfOrigin"
                                            render={({ field }) => (
                                                <Select onValueChange={field.onChange} value={field.value}>
                                                    <SelectTrigger id="country-of-origin" className="mt-2"><SelectValue placeholder="Select a country..." /></SelectTrigger>
                                                    <SelectContent><ScrollArea className="h-72">{countries.map((country) => (<SelectItem key={country.code} value={country.name}>{country.name}</SelectItem>))}</ScrollArea></SelectContent>
                                                </Select>
                                            )}
                                        />
                                         {form.formState.errors.countryOfOrigin && <p className="text-sm font-medium text-destructive mt-1">{form.formState.errors.countryOfOrigin.message}</p>}
                                    </div>
                                    <div>
                                        <Label htmlFor="supplierName">Original Supplier Name</Label>
                                        <Input id="supplierName" {...form.register('supplierName')} className="mt-2"/>
                                    </div>
                                    <div>
                                        <Label htmlFor="importPoNumber">Import PO Number</Label>
                                        <Input id="importPoNumber" {...form.register('importPoNumber')} className="mt-2"/>
                                    </div>
                                    <div className="md:col-span-3">
                                        <Label htmlFor="importDeclarationNumber">Import Declaration Number</Label>
                                        <Input id="importDeclarationNumber" {...form.register('importDeclarationNumber')} className="mt-2"/>
                                    </div>
                                </div>
                            )}
                             <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 pt-4 border-t">
                                 <div className="space-y-2">
                                    <Label>Legal Submission Date</Label>
                                    <div className="flex items-center gap-2">
                                        <Controller control={form.control} name="legalAffairsSubmissionDate"
                                            render={({ field }) => (
                                                <Popover>
                                                    <PopoverTrigger asChild>
                                                        <Button variant={"outline"} className={cn("w-full justify-start text-left font-normal", !field.value && "text-muted-foreground")} disabled>
                                                            <CalendarIcon className="mr-2 h-4 w-4" />{field.value ? format(field.value, "PPP") : <span>Not Submitted</span>}
                                                        </Button>
                                                    </PopoverTrigger>
                                                    <PopoverContent className="w-auto p-0"><Calendar mode="single" selected={field.value} onSelect={field.onChange} initialFocus /></PopoverContent>
                                                </Popover>
                                            )}
                                        />
                                    </div>
                                </div>
                                <DateField name="legalizationCompletionDate" label="Legalization Complete Date" />
                                <DateField name="finalDocumentsSentToClientDate" label="Final Docs to Client Date" />
                                <div className="space-y-2">
                                    <Label>COO Type</Label>
                                    <Controller control={form.control} name="cooType"
                                        render={({ field }) => (
                                            <Select onValueChange={field.onChange} value={field.value}>
                                                <SelectTrigger><SelectValue /></SelectTrigger>
                                                <SelectContent>
                                                    <SelectItem value="Not Applicable">Not Applicable</SelectItem>
                                                    <SelectItem value="Broker - Local">Broker - Local</SelectItem>
                                                    <SelectItem value="Legal - Foreign">Legal - Foreign</SelectItem>
                                                </SelectContent>
                                            </Select>
                                        )}
                                    />
                                </div>
                            </div>
                        </CardContent>
                    </Card>

                    <div>
                        <Label>Invoice & COO Line Items</Label>
                        <p className="text-sm text-muted-foreground">
                            For each item, specify its origin and fetch the Arabic description. Changes are saved when you generate documents or click 'Save Changes'.
                        </p>
                        <div className="mt-2 rounded-md border">
                            <Table>
                                <TableHeader>
                                    <TableRow>
                                        <TableHead>Description (English)</TableHead>
                                        <TableHead>Country of Origin</TableHead>
                                        <TableHead>HS Code</TableHead>
                                        <TableHead>Description (Arabic)</TableHead>
                                        <TableHead className="text-right">Action</TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {items.map((item, index) => (
                                        <TableRow key={item.id}>
                                            <TableCell>{item.description}</TableCell>
                                            <TableCell>
                                                <Input placeholder="e.g. China" value={item.countryOfOrigin} onChange={(e) => handleItemChange(index, 'countryOfOrigin', e.target.value)} className="w-32"/>
                                            </TableCell>
                                            <TableCell>{item.hsCode}</TableCell>
                                            <TableCell className="font-arabic text-sm">{item.arabicDescription || 'N/A'}</TableCell>
                                            <TableCell className="text-right">
                                                <Button size="sm" variant="outline" onClick={() => handleFetchHsCode(index)} disabled={isLoading}>
                                                    {isLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
                                                    <span className="ml-2">Fetch Arabic Desc.</span>
                                                </Button>
                                            </TableCell>
                                        </TableRow>
                                    ))}
                                </TableBody>
                            </Table>
                        </div>
                    </div>
                    
                    <div className="space-y-2 pt-4 border-t">
                        <Label htmlFor="legalDocsRemarks">Remarks</Label>
                        <Textarea id="legalDocsRemarks" {...form.register('legalDocsRemarks')} placeholder="Add any notes related to legal documents..." />
                    </div>

                    <div className="flex justify-end gap-4">
                        <Button variant="outline" onClick={form.handleSubmit(handleSaveChanges)} disabled={isSaving}>
                            {isSaving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
                            Save Changes
                        </Button>
                        <Button variant="secondary" onClick={form.handleSubmit(handleGenerateSamples)} disabled={isGenerating}>
                            {isGenerating ? <Loader2 className="mr-2 h-4 w-4 animate-spin"/> : <Files className="mr-2 h-4 w-4"/>}
                            Generate Document Samples
                        </Button>
                        <Button onClick={handleSubmitToLegal} disabled={isSaving}>
                            {isSaving ? <Loader2 className="mr-2 h-4 w-4 animate-spin"/> : <ClipboardCheck className="mr-2 h-4 w-4"/>}
                            Submit to Legal Affairs
                        </Button>
                         <Button onClick={handleGenerateFinalDocs} variant="default" disabled={isGeneratingFinal}>
                            {isGeneratingFinal ? <Loader2 className="mr-2 h-4 w-4 animate-spin"/> : <FileArchive className="mr-2 h-4 w-4"/>}
                            Generate Final Docs
                        </Button>
                    </div>
                </form>
            </CardContent>
            </Card>

            <Dialog open={isPreviewOpen} onOpenChange={setIsPreviewOpen}>
                <DialogContent className="max-w-4xl h-[90vh] flex flex-col">
                    <DialogHeader>
                        <DialogTitle>Legal Document Samples</DialogTitle>
                        <DialogDescription>This is a preview. The documents have not been saved.</DialogDescription>
                    </DialogHeader>
                    {isGenerating ? (
                        <div className="flex items-center justify-center h-full">
                            <Loader2 className="h-8 w-8 animate-spin text-primary" />
                            <p className="ml-4 text-lg">Generating documents...</p>
                        </div>
                    ) : (
                        previewContent && (
                            <Tabs defaultValue="invoice" className="flex-grow flex flex-col">
                                <TabsList className="grid w-full grid-cols-3">
                                    <TabsTrigger value="invoice"><FileText className="mr-2 h-4 w-4" /> Commercial Invoice</TabsTrigger>
                                    <TabsTrigger value="packing-list"><Package className="mr-2 h-4 w-4" /> Packing List</TabsTrigger>
                                    <TabsTrigger value="coo"><FileText className="mr-2 h-4 w-4" /> Certificate of Origin</TabsTrigger>
                                </TabsList>
                                <TabsContent value="invoice" className="flex-grow h-0 bg-white">
                                    <div className="h-full overflow-auto border rounded-md" dangerouslySetInnerHTML={{ __html: previewContent.invoice }}/>
                                </TabsContent>
                                <TabsContent value="packing-list" className="flex-grow h-0 bg-white">
                                    <div className="h-full overflow-auto border rounded-md" dangerouslySetInnerHTML={{ __html: previewContent.packingList }}/>
                                </TabsContent>
                                <TabsContent value="coo" className="flex-grow h-0 bg-white">
                                    <div className="h-full overflow-auto border rounded-md" dangerouslySetInnerHTML={{ __html: previewContent.coo }}/>
                                </TabsContent>
                            </Tabs>
                        )
                    )}
                </DialogContent>
            </Dialog>

             <Dialog open={isFinalDocsDialogOpen} onOpenChange={setFinalDocsDialogOpen}>
                <DialogContent className="max-w-4xl h-[90vh] flex flex-col">
                    <DialogHeader>
                        <DialogTitle>Final Document Generation</DialogTitle>
                        <DialogDescription>Review the final documents below. Saving will add them to the order's official document history.</DialogDescription>
                    </DialogHeader>
                    {isGeneratingFinal ? (
                        <div className="flex items-center justify-center h-full">
                            <Loader2 className="h-8 w-8 animate-spin text-primary" />
                            <p className="ml-4 text-lg">Generating final documents...</p>
                        </div>
                    ) : (
                        finalDocsPreview && (
                            <Tabs defaultValue="invoice" className="flex-grow flex flex-col">
                                <TabsList className="grid w-full grid-cols-2">
                                    <TabsTrigger value="invoice"><FileText className="mr-2 h-4 w-4" /> Commercial Invoice</TabsTrigger>
                                    <TabsTrigger value="packing-list"><Package className="mr-2 h-4 w-4" /> Packing List</TabsTrigger>
                                </TabsList>
                                <TabsContent value="invoice" className="flex-grow h-0 bg-white">
                                    <div className="h-full overflow-auto border rounded-md" dangerouslySetInnerHTML={{ __html: finalDocsPreview[0].content }}/>
                                </TabsContent>
                                <TabsContent value="packing-list" className="flex-grow h-0 bg-white">
                                    <div className="h-full overflow-auto border rounded-md" dangerouslySetInnerHTML={{ __html: finalDocsPreview[1].content }}/>
                                </TabsContent>
                            </Tabs>
                        )
                    )}
                    <DialogFooter>
                        <Button variant="outline" onClick={() => setFinalDocsDialogOpen(false)}>Cancel</Button>
                        <Button onClick={handleSaveFinalDocs} disabled={isSavingFinal || !finalDocsPreview}>
                            {isSavingFinal ? <Loader2 className="mr-2 h-4 w-4 animate-spin"/> : <Save className="mr-2 h-4 w-4"/>}
                            Save Final Documents to Order
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </>
    );
}
