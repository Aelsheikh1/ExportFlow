

'use client';

import { useReducer, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import jsPDF from 'jspdf';
import html2canvas from 'html2canvas';
import { useToast } from '@/hooks/use-toast';
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Separator } from "@/components/ui/separator";
import { Info, Loader2, FileSignature, CheckCircle, Trash2, PlusCircle, Printer, Save, Coins, Truck, Anchor, Plane, Share2, Clipboard, RotateCcw, CopyCheck, FileText, ChevronRight, Ban, Building } from 'lucide-react';
import type { QuotationWithLead, OrderItem, AdditionalExpense, CompanySettings, QuotationData, GeneratedDocument, CompanyKey } from "@/lib/types";
import { type User } from "lucia";
import { format, addDays } from 'date-fns';
import { updateQuotationAction, convertQuotationToOrder, generateQuotationPreviewAction, addQuotationAction } from '@/app/actions';
import { MakkaLogo } from './icons/MakkaLogo';
import { MigLogo } from './icons/MigLogo';
import { FibcoLogo } from './icons/FibcoLogo';

const ensureItemDefaults = (item: Partial<OrderItem>): OrderItem => ({
    id: item.id || crypto.randomUUID(),
    itemCode: item.itemCode || '',
    itemERPCode: item.itemERPCode || '',
    description: item.description || '',
    uom: item.uom || 'PC',
    quantity: item.quantity || 1,
    unitPrice: item.unitPrice || 0,
    totalPrice: (item.quantity || 1) * (item.unitPrice || 0),
    hsCode: item.hsCode || '',
    arabicDescription: item.arabicDescription || '',
    netWeight: item.netWeight || 0,
    grossWeight: item.grossWeight || 0,
    countryOfOrigin: item.countryOfOrigin || '',
});

const DeliveryMethodIcon = ({ method }: { method: string }) => {
    const lowerMethod = (method || '').toLowerCase();
    if (lowerMethod.includes('sea')) return <Anchor className="inline-block mr-2 h-4 w-4" />;
    if (lowerMethod.includes('air')) return <Plane className="inline-block mr-2 h-4 w-4" />;
    if (lowerMethod.includes('inland')) return <Truck className="inline-block mr-2 h-4 w-4" />;
    return <Truck className="inline-block mr-2 h-4 w-4" />;
};

type FormState = {
    items: OrderItem[];
    commercialTerms: {
        company: CompanyKey;
        goodsType: string;
        deliveryMethod: string;
        deliveryTerm: string;
        paymentTerm: string;
        installmentDetails: string;
        quoteValidity: string;
        remarks: string;
        currency: string;
        portOfLoading: string;
        portOfDischarge: string;
    };
    additionalExpenses: AdditionalExpense[];
    discountPercentage?: number;
    discountAmount?: number;
};

type FormAction =
    | { type: 'SET_FORM_DATA'; payload: FormState }
    | { type: 'UPDATE_ITEM'; index: number; field: keyof OrderItem; value: any }
    | { type: 'ADD_ITEM' }
    | { type: 'REMOVE_ITEM'; index: number }
    | { type: 'UPDATE_TERMS'; field: keyof FormState['commercialTerms']; value: string }
    | { type: 'ADD_EXPENSE' }
    | { type: 'UPDATE_EXPENSE'; index: number; field: keyof AdditionalExpense; value: any }
    | { type: 'REMOVE_EXPENSE'; id: string }
    | { type: 'SET_DISCOUNT_PERCENTAGE'; value?: number }
    | { type: 'SET_DISCOUNT_AMOUNT'; value?: number };

const calculateSubTotal = (state: FormState) => {
    const itemsSubTotal = state.items.reduce((sum, item) => sum + item.totalPrice, 0);
    const expensesTotal = state.additionalExpenses.reduce((sum, expense) => sum + (Number(expense.value) || 0), 0);
    return itemsSubTotal + expensesTotal;
};

function formReducer(state: FormState, action: FormAction): FormState {
    switch (action.type) {
        case 'UPDATE_ITEM': {
            const newItems = [...state.items];
            const itemToUpdate = { ...newItems[action.index], [action.field]: action.value };
            if (action.field === 'quantity' || action.field === 'unitPrice') {
                itemToUpdate.totalPrice = (Number(itemToUpdate.quantity) || 0) * (Number(itemToUpdate.unitPrice) || 0);
            }
            newItems[action.index] = itemToUpdate;
            return { ...state, items: newItems };
        }
        case 'ADD_ITEM':
            return { ...state, items: [...state.items, ensureItemDefaults({})] };
        case 'REMOVE_ITEM':
            return { ...state, items: state.items.filter((_, i) => i !== action.index) };
        case 'UPDATE_TERMS':
            return { ...state, commercialTerms: { ...state.commercialTerms, [action.field]: action.value } };
        case 'ADD_EXPENSE':
            return { ...state, additionalExpenses: [...state.additionalExpenses, { id: crypto.randomUUID(), name: '', value: 0 }] };
        case 'UPDATE_EXPENSE': {
            const newExpenses = [...state.additionalExpenses];
            (newExpenses[action.index] as any)[action.field] = action.value;
            return { ...state, additionalExpenses: newExpenses };
        }
        case 'REMOVE_EXPENSE':
            return { ...state, additionalExpenses: state.additionalExpenses.filter(e => e.id !== action.id) };
        case 'SET_DISCOUNT_PERCENTAGE': {
            const subTotal = calculateSubTotal(state);
            const newDiscountAmount = subTotal > 0 ? (subTotal * (action.value || 0)) / 100 : 0;
            return { ...state, discountPercentage: action.value, discountAmount: Number(newDiscountAmount.toFixed(2)) };
        }
        case 'SET_DISCOUNT_AMOUNT': {
            const subTotal = calculateSubTotal(state);
            const newDiscountPercentage = subTotal > 0 ? ((action.value || 0) / subTotal) * 100 : 0;
            return { ...state, discountAmount: action.value, discountPercentage: Number(newDiscountPercentage.toFixed(2)) };
        }
        default:
            return state;
    }
}


interface QuotationDetailsProps {
    initialQuotation: QuotationWithLead;
    settings: CompanySettings;
    user: User | null;
    isNew?: boolean;
}

export function QuotationDetails({ initialQuotation, settings, user, isNew = false }: QuotationDetailsProps) {
    const router = useRouter();
    const { toast } = useToast();
    const [isSaving, setIsSaving] = useState(false);
    const [isConfirming, setIsConfirming] = useState(false);
    const [isGenerating, startGeneratingTransition] = useTransition();
    const [previewContent, setPreviewContent] = useState<GeneratedDocument | null>(null);
    const [isPreviewOpen, setIsPreviewOpen] = useState(false);

    const isEditable = initialQuotation.status === 'Draft' || initialQuotation.status === 'Sent' || isNew;

    const initialState: FormState = {
        items: (initialQuotation.data.items?.length > 0) ? initialQuotation.data.items.map(ensureItemDefaults) : [ensureItemDefaults({})],
        commercialTerms: {
            company: initialQuotation.data.company || 'Makka',
            goodsType: initialQuotation.data.goodsType || '',
            currency: initialQuotation.data.currency || 'USD',
            deliveryMethod: initialQuotation.data.deliveryMethod || '',
            deliveryTerm: initialQuotation.data.deliveryTerm || '',
            paymentTerm: initialQuotation.data.paymentTerm || '',
            installmentDetails: initialQuotation.data.installmentDetails || '',
            quoteValidity: initialQuotation.data.quoteValidity || '15 Days',
            remarks: initialQuotation.data.remarks || '',
            portOfLoading: initialQuotation.data.portOfLoading || '',
            portOfDischarge: initialQuotation.data.portOfDischarge || '',
        },
        additionalExpenses: initialQuotation.data.additionalExpenses || [],
        discountPercentage: initialQuotation.data.discountPercentage || 0,
        discountAmount: initialQuotation.data.discountAmount || 0,
    };

    const [state, dispatch] = useReducer(formReducer, initialState);
    
    const itemsSubTotal = state.items.reduce((sum, item) => sum + item.totalPrice, 0);
    const expensesTotal = state.additionalExpenses.reduce((sum, expense) => sum + (Number(expense.value) || 0), 0);
    const subTotal = itemsSubTotal + expensesTotal;
    const netTotal = subTotal - (state.discountAmount || 0);
    const currency = state.commercialTerms.currency;

    const handleSave = async () => {
        setIsSaving(true);
        try {
            const dataToSave: Partial<QuotationData> = { 
                ...state.commercialTerms,
                items: state.items,
                additionalExpenses: state.additionalExpenses,
                itemsSubTotal, expensesTotal, subTotal, netTotal,
                discountPercentage: state.discountPercentage,
                discountAmount: state.discountAmount,
            };

            if (isNew) {
                const result = await addQuotationAction(initialQuotation.leadId, dataToSave);
                if (result.success && result.quotation) {
                    toast({ title: 'Success', description: 'Quotation created and saved successfully.' });
                    router.replace(`/quotations/${result.quotation.id}`);
                } else {
                     throw new Error(result.message || "Failed to create new quotation.");
                }
            } else {
                 const result = await updateQuotationAction(initialQuotation.id, { data: { ...initialQuotation.data, ...dataToSave }});
                if (result) {
                    toast({ title: 'Success', description: 'Quotation saved successfully.' });
                } else {
                    throw new Error("Failed to save quotation.");
                }
            }

        } catch (error) {
            toast({ variant: 'destructive', title: 'Error', description: error instanceof Error ? error.message : 'An unknown error occurred.' });
        } finally {
            setIsSaving(false);
        }
    };
    
    const handleGeneratePreview = () => {
        startGeneratingTransition(async () => {
            const dataForGen: Partial<QuotationData> = {
                ...initialQuotation.data,
                ...state.commercialTerms,
                items: state.items,
                additionalExpenses: state.additionalExpenses,
                itemsSubTotal, expensesTotal, subTotal, netTotal,
                discountPercentage: state.discountPercentage,
                discountAmount: state.discountAmount
            };

            const result = await generateQuotationPreviewAction(isNew ? initialQuotation.leadId : initialQuotation.id, dataForGen);
            if (result.success && result.document) {
                setPreviewContent(result.document);
                setIsPreviewOpen(true);
            } else {
                toast({ variant: 'destructive', title: 'GENERATING QUOTATION PDF FAILED', description: result.message });
            }
        });
    };

    const handleConfirmAndConvert = async () => {
        if(isNew) {
            toast({ variant: 'destructive', title: 'Save First', description: 'Please save the quotation before converting it to an order.' });
            return;
        }

        setIsConfirming(true);
        try {
            await handleSave();
            const result = await convertQuotationToOrder(initialQuotation.id);
            if (result.success && result.orderId) {
                toast({ title: 'Success!', description: 'Quotation converted to order. Redirecting...' });
                router.push(`/export-orders/${result.orderId}`);
            } else {
                throw new Error(result.message);
            }
        } catch (error) {
            toast({ variant: 'destructive', title: 'Conversion Failed', description: error instanceof Error ? error.message : 'An unknown error occurred.' });
        } finally {
            setIsConfirming(false);
        }
    };

    const handleDownloadPdf = () => {
        const input = document.getElementById('quotation-preview-content');
        if (input && previewContent) {
            html2canvas(input, {
                scale: 2, // Higher scale for better resolution
                useCORS: true,
                logging: true,
                width: input.scrollWidth,
                height: input.scrollHeight
            }).then((canvas) => {
                const imgData = canvas.toDataURL('image/png');
                const pdf = new jsPDF('p', 'mm', 'a4');
                const pdfWidth = pdf.internal.pageSize.getWidth();
                const pdfHeight = pdf.internal.pageSize.getHeight();
                const canvasWidth = canvas.width;
                const canvasHeight = canvas.height;
                const ratio = Math.min(pdfWidth / canvasWidth, pdfHeight / canvasHeight);
                const imgX = (pdfWidth - canvasWidth * ratio) / 2;
                const imgY = 0;
                pdf.addImage(imgData, 'PNG', imgX, imgY, canvasWidth * ratio, canvasHeight * ratio);
                pdf.save(previewContent.fileName);
            });
        }
    };

    return (
        <>
            <Card>
                <CardHeader>
                    <CardTitle>{isNew ? 'New Quotation' : `Quotation: ${initialQuotation.quotationCode}`}</CardTitle>
                    <CardDescription>
                        For Lead: <span className="font-semibold text-primary">{initialQuotation.lead.name}</span>
                        {!isNew && ` | Status: ${initialQuotation.status}`}
                    </CardDescription>
                </CardHeader>
                <CardContent className="space-y-6">
                    <Separator/>
                    <div>
                        <h3 className="text-lg font-semibold mb-2">Core Details</h3>
                         <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                            <div className="space-y-2">
                                <Label>Shipper / Company</Label>
                                <Select value={state.commercialTerms.company} onValueChange={(v) => dispatch({type:'UPDATE_TERMS', field:'company', value:v as CompanyKey})} disabled={!isEditable}>
                                    <SelectTrigger><SelectValue /></SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="Makka"><div className="flex items-center gap-2"> <MakkaLogo className="h-4"/> Makka</div></SelectItem>
                                        <SelectItem value="MIG"><div className="flex items-center gap-2"><MigLogo className="h-4"/> MIG</div></SelectItem>
                                        <SelectItem value="Fibcoglobal"><div className="flex items-center gap-2"><FibcoLogo className="h-4" /> Fibco</div></SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>
                             <div className="space-y-2">
                                <Label>Goods Type</Label>
                                <Input value={state.commercialTerms.goodsType} onChange={e => dispatch({type:'UPDATE_TERMS', field:'goodsType', value:e.target.value})} disabled={!isEditable}/>
                            </div>
                        </div>
                    </div>
                    <Separator/>

                    <div className="rounded-md border max-h-[400px] overflow-auto relative">
                        <Table>
                            <TableHeader className="sticky top-0 bg-muted/80 backdrop-blur-sm z-10">
                                <TableRow>
                                    <TableHead className="w-[150px]">Item Code</TableHead>
                                    <TableHead className="w-[300px]">Description</TableHead>
                                    <TableHead className="w-[150px]">Origin</TableHead>
                                    <TableHead className="w-[150px]">HS Code</TableHead>
                                    <TableHead className="w-[120px]">UOM</TableHead>
                                    <TableHead className="w-[100px]">Qty</TableHead>
                                    <TableHead className="w-[150px]">Unit Price</TableHead>
                                    <TableHead className="w-[150px]">Total</TableHead>
                                    <TableHead className="w-[80px]">Action</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {state.items.map((item, index) => (
                                    <TableRow key={item.id}>
                                        <TableCell><Input value={item.itemCode || ''} onChange={e => dispatch({type: 'UPDATE_ITEM', index, field: 'itemCode', value: e.target.value})} disabled={!isEditable} /></TableCell>
                                        <TableCell><Textarea value={item.description} onChange={e => dispatch({type: 'UPDATE_ITEM', index, field: 'description', value: e.target.value})} disabled={!isEditable} className="min-h-[40px]"/></TableCell>
                                        <TableCell><Input value={item.countryOfOrigin || ''} onChange={e => dispatch({type: 'UPDATE_ITEM', index, field: 'countryOfOrigin', value: e.target.value})} disabled={!isEditable} placeholder="e.g. China"/></TableCell>
                                        <TableCell><Input value={item.hsCode || ''} onChange={e => dispatch({type: 'UPDATE_ITEM', index, field: 'hsCode', value: e.target.value})} disabled={!isEditable} placeholder="e.g. 3923.21"/></TableCell>
                                        <TableCell>
                                            <Select value={item.uom || 'PC'} onValueChange={(value) => dispatch({type: 'UPDATE_ITEM', index, field: 'uom', value})} disabled={!isEditable}>
                                                <SelectTrigger><SelectValue/></SelectTrigger>
                                                <SelectContent>{(settings.uomOptions || []).map(uom => (<SelectItem key={uom} value={uom}>{uom}</SelectItem>))}</SelectContent>
                                            </Select>
                                        </TableCell>
                                        <TableCell><Input type="number" value={item.quantity} onChange={e => dispatch({type: 'UPDATE_ITEM', index, field: 'quantity', value: Number(e.target.value)})} disabled={!isEditable}/></TableCell>
                                        <TableCell><Input type="number" value={item.unitPrice} onChange={e => dispatch({type: 'UPDATE_ITEM', index, field: 'unitPrice', value: Number(e.target.value)})} disabled={!isEditable}/></TableCell>
                                        <TableCell>{currency} {item.totalPrice.toFixed(2)}</TableCell>
                                        <TableCell><Button size="icon" variant="ghost" onClick={() => dispatch({type: 'REMOVE_ITEM', index})} disabled={!isEditable}><Trash2 className="h-4 w-4 text-destructive"/></Button></TableCell>
                                    </TableRow>
                                ))}
                            </TableBody>
                        </Table>
                    </div>
                    <Button variant="outline" size="sm" onClick={() => dispatch({type: 'ADD_ITEM'})} disabled={!isEditable}><PlusCircle className="mr-2 h-4 w-4"/> Add Item</Button>
                    
                    <Separator/>

                     <div>
                        <h3 className="text-lg font-semibold mb-2">Commercial Terms</h3>
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                            <div className="space-y-2">
                                <Label>Currency</Label>
                                <Select value={state.commercialTerms.currency} onValueChange={(v) => dispatch({type:'UPDATE_TERMS', field:'currency', value:v})} disabled={!isEditable}>
                                    <SelectTrigger><SelectValue /></SelectTrigger>
                                    <SelectContent>{(settings.currencies || []).map(c => (<SelectItem key={c} value={c}>{c}</SelectItem>))}</SelectContent>
                                </Select>
                            </div>
                            <div className="space-y-2">
                                <Label>Delivery Method</Label>
                                <Select value={state.commercialTerms.deliveryMethod} onValueChange={(v) => dispatch({type:'UPDATE_TERMS', field:'deliveryMethod', value:v})} disabled={!isEditable}>
                                    <SelectTrigger><SelectValue/></SelectTrigger>
                                    <SelectContent>{(settings.deliveryMethods || []).map(m => (<SelectItem key={m} value={m}><DeliveryMethodIcon method={m}/>{m}</SelectItem>))}</SelectContent>
                                </Select>
                            </div>
                            <div className="space-y-2">
                                <Label>Delivery Term (Incoterm)</Label>
                                <Select value={state.commercialTerms.deliveryTerm} onValueChange={(v) => dispatch({type:'UPDATE_TERMS', field:'deliveryTerm', value:v})} disabled={!isEditable}>
                                    <SelectTrigger><SelectValue/></SelectTrigger>
                                    <SelectContent>{(settings.deliveryTerms || []).map(t => (<SelectItem key={t} value={t}>{t}</SelectItem>))}</SelectContent>
                                </Select>
                            </div>
                            <div className="space-y-2">
                                <Label>Port of Loading</Label>
                                <Input value={state.commercialTerms.portOfLoading} onChange={e => dispatch({type:'UPDATE_TERMS', field:'portOfLoading', value:e.target.value})} disabled={!isEditable}/>
                            </div>
                             <div className="space-y-2">
                                <Label>Port of Discharge</Label>
                                <Input value={state.commercialTerms.portOfDischarge} onChange={e => dispatch({type:'UPDATE_TERMS', field:'portOfDischarge', value:e.target.value})} disabled={!isEditable}/>
                            </div>
                            <div className="space-y-2">
                                <Label>Payment Term</Label>
                                <Select value={state.commercialTerms.paymentTerm} onValueChange={(v) => dispatch({type:'UPDATE_TERMS', field:'paymentTerm', value:v})} disabled={!isEditable}>
                                    <SelectTrigger><SelectValue/></SelectTrigger>
                                    <SelectContent>{(settings.paymentTerms || []).map(t => (<SelectItem key={t} value={t}>{t}</SelectItem>))}</SelectContent>
                                </Select>
                            </div>
                             <div className="space-y-2">
                                <Label>Validity</Label>
                                <Input value={state.commercialTerms.quoteValidity} onChange={e => dispatch({type:'UPDATE_TERMS', field:'quoteValidity', value:e.target.value})} disabled={!isEditable}/>
                            </div>
                        </div>
                        <div className="mt-4 space-y-2">
                            <Label>Remarks</Label>
                            <Textarea value={state.commercialTerms.remarks} onChange={e => dispatch({type:'UPDATE_TERMS', field:'remarks', value:e.target.value})} disabled={!isEditable} placeholder="Other remarks / conditions" />
                        </div>
                    </div>

                    <Separator/>

                     <div className="flex justify-end mt-4">
                        <div className="text-right space-y-2 w-[450px]">
                            <div className="flex justify-end items-center gap-4"><Label className="text-muted-foreground">Items Subtotal</Label><span className="font-semibold w-32 text-left">{currency} {itemsSubTotal.toFixed(2)}</span></div>
                            <div className="space-y-2">
                                {state.additionalExpenses.map((expense, index) => (
                                    <div key={expense.id} className="flex justify-end items-center gap-2">
                                        <Select value={expense.name} onValueChange={(value) => dispatch({type: 'UPDATE_EXPENSE', index, field: 'name', value})} disabled={!isEditable}>
                                            <SelectTrigger className="h-8 w-[200px]"><SelectValue placeholder="Select Expense" /></SelectTrigger>
                                            <SelectContent>{(settings.expenseTypes || []).map(type => (<SelectItem key={type} value={type}>{type}</SelectItem>))}</SelectContent>
                                        </Select>
                                        <Input type="number" placeholder="Value" value={expense.value} onChange={(e) => dispatch({type: 'UPDATE_EXPENSE', index, field: 'value', value: Number(e.target.value)})} disabled={!isEditable} className="h-8 w-24" />
                                        <Button size="icon" variant="ghost" onClick={() => dispatch({type: 'REMOVE_EXPENSE', id: expense.id})} disabled={!isEditable}><Trash2 className="h-4 w-4 text-destructive" /></Button>
                                    </div>
                                ))}
                                {state.additionalExpenses.length < 3 && isEditable && (<div className="flex justify-end"><Button variant="link" size="sm" onClick={() => dispatch({type: 'ADD_EXPENSE'})}>+ Add Expense</Button></div>)}
                            </div>
                            <div className="flex justify-end items-center gap-4 pt-2 border-t"><Label className="text-muted-foreground">Total Before Discount</Label><span className="font-semibold w-32 text-left">{currency} {subTotal.toFixed(2)}</span></div>
                            <div className="flex justify-end items-center gap-4">
                                <Label htmlFor="discountPercentage" className="text-muted-foreground">Discount</Label>
                                <div className="flex items-center gap-2">
                                    <Input id="discountPercentage" type="number" placeholder="%" value={state.discountPercentage || ''} onChange={(e) => dispatch({type: 'SET_DISCOUNT_PERCENTAGE', value: Number(e.target.value)})} disabled={!isEditable} className="w-20 h-8" />
                                    <Input type="number" placeholder="Amount" value={state.discountAmount || ''} onChange={(e) => dispatch({type: 'SET_DISCOUNT_AMOUNT', value: Number(e.target.value)})} disabled={!isEditable} className="w-24 h-8" />
                                </div>
                            </div>
                            <div className="flex justify-end items-center gap-4 pt-2 border-t"><Label className="text-lg">NET TOTAL</Label><span className="font-bold text-lg w-32 text-left">{currency} {netTotal.toFixed(2)}</span></div>
                        </div>
                    </div>
                </CardContent>
                <CardFooter className="flex justify-between gap-2">
                    {isNew ? (
                        <Button variant="destructive" onClick={() => router.back()}>
                           <Ban className="mr-2 h-4 w-4"/> Cancel
                        </Button>
                    ) : <div></div>}
                    <div className="flex justify-end gap-2">
                        <Button variant="outline" onClick={handleGeneratePreview} disabled={isGenerating}>{isGenerating && <Loader2 className="mr-2 h-4 w-4 animate-spin"/>}Generate PDF</Button>
                        <Button onClick={handleSave} disabled={isSaving || !isEditable}>{isSaving && <Loader2 className="mr-2 h-4 w-4 animate-spin"/>}Save Changes</Button>
                        <Button onClick={handleConfirmAndConvert} disabled={isConfirming || initialQuotation.status === 'Converted' || !isEditable || isNew}>
                            {isConfirming && <Loader2 className="mr-2 h-4 w-4 animate-spin"/>}
                            {initialQuotation.status === 'Converted' ? 'Converted' : 'Confirm & Convert to Order'}
                        </Button>
                    </div>
                </CardFooter>
            </Card>

            <Dialog open={isPreviewOpen} onOpenChange={setIsPreviewOpen}>
                <DialogContent className="max-w-4xl h-[90vh]">
                     <DialogHeader>
                        <DialogTitle className="flex items-center gap-2 text-xl font-headline">
                            <FileSignature className="h-5 w-5 text-primary" />
                            Quotation Preview
                        </DialogTitle>
                        <DialogDescription>{previewContent?.fileName}</DialogDescription>
                    </DialogHeader>
                    <div className="h-full overflow-auto border rounded-md bg-white dark:bg-gray-800">
                        {isGenerating && !previewContent ? (
                            <div className="flex items-center justify-center h-full"><Loader2 className="h-8 w-8 animate-spin text-primary"/><p className="ml-4 text-lg">Generating Preview...</p></div>
                        ) : previewContent ? (
                             <div id="quotation-preview-content" dangerouslySetInnerHTML={{ __html: previewContent.content }} />
                        ) : (
                            <p>No preview available.</p>
                        )}
                    </div>
                    <DialogFooter>
                        <Button variant="outline" onClick={handleDownloadPdf} disabled={!previewContent}>
                            <Printer className="mr-2 h-4 w-4"/> Download as PDF
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </>
    );

    

}
