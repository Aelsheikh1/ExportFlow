

"use client"

import { useState, useTransition, useEffect, useReducer } from 'react';
import jsPDF from 'jspdf';
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from "@/hooks/use-toast";
import { Info, Loader2, FileSignature, CheckCircle, Trash2, PlusCircle, Printer, RefreshCcw, Save, Coins, Truck, Anchor, Plane, Share2, Clipboard, RotateCcw, CopyCheck, FileText, Eye, ChevronLeft, ChevronRight } from 'lucide-react';
import type { ExportOrderWithClient, OrderItem, GeneratedDocument, CompanySettings, AdditionalExpense, ExportOrderData } from '@/lib/types';
import { generateQuotationPreviewAction, confirmQuotationAction, updateOrderDataAction, unconfirmQuotationAction, saveQuotationAction, createSharableQuotationLinkAction } from '@/app/actions';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogFooter } from '../ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../ui/select';
import { Separator } from '../ui/separator';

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

interface OrderQuotationFormProps {
    order: ExportOrderWithClient;
    settings: CompanySettings;
    onOrderUpdate: (order: ExportOrderWithClient) => void;
    onQuotationConfirmed: (order: ExportOrderWithClient) => void;
    onNavigate: (tab: 'details' | 'quotation' | 'pi' | 'sales-order' | 'workflow' | 'documents') => void;
}

function OrderQuotationForm({ order, settings, onOrderUpdate, onQuotationConfirmed, onNavigate }: OrderQuotationFormProps) {
    const { toast } = useToast();
    const isEditable = order.status === 'Draft' || order.status === 'Quoted';
    
    const initialState: FormState = {
        items: (order.data.items && order.data.items.length > 0) ? order.data.items.map(ensureItemDefaults) : [ensureItemDefaults({})],
        commercialTerms: {
            deliveryMethod: order.data.deliveryMethod || '',
            deliveryTerm: order.data.deliveryTerm || '',
            paymentTerm: order.data.paymentTerm || '',
            installmentDetails: order.data.installmentDetails || '',
            quoteValidity: order.data.quoteValidity || '',
            remarks: order.data.remarks || '',
            currency: order.data.currency || 'USD',
            portOfLoading: order.data.portOfLoading || '',
            portOfDischarge: order.data.portOfDischarge || '',
        },
        additionalExpenses: order.data.additionalExpenses || [],
        discountPercentage: order.data.discountPercentage,
        discountAmount: order.data.discountAmount,
    };
    
    const [state, dispatch] = useReducer(formReducer, initialState);
    
    const itemsSubTotal = state.items.reduce((sum, item) => sum + item.totalPrice, 0);
    const expensesTotal = state.additionalExpenses.reduce((sum, expense) => sum + (Number(expense.value) || 0), 0);
    const subTotal = itemsSubTotal + expensesTotal;
    const netTotal = subTotal - (state.discountAmount || 0);
    const currency = state.commercialTerms.currency;

    const handleSaveItems = async () => {
        const totalAmount = netTotal;
        const dataToSave: Partial<ExportOrderData> = {
            items: state.items,
            totalAmount: totalAmount.toFixed(2),
            ...state.commercialTerms,
            additionalExpenses: state.additionalExpenses,
            discountPercentage: state.discountPercentage,
            discountAmount: state.discountAmount,
            netTotal: netTotal,
            subTotal: subTotal,
            itemsSubTotal: itemsSubTotal,
            expensesTotal: expensesTotal,
        };
        const result = await updateOrderDataAction(order.id, dataToSave);
        if (result.success) {
            toast({ title: "Quotation Details Saved" });
            onOrderUpdate({ ...order, data: { ...order.data, ...dataToSave } });
        } else {
            toast({ variant: "destructive", title: 'Save Failed', description: result.message });
        }
        return { success: result.success, data: dataToSave };
    };

    return (
        <div className="space-y-6">
            <div className="rounded-md border max-h-[400px] overflow-auto relative">
                <Table>
                    <TableHeader className="sticky top-0 bg-muted/80 backdrop-blur-sm z-10">
                        <TableRow>
                            <TableHead className="min-w-[150px]">Item Code</TableHead>
                            <TableHead className="min-w-[300px]">Description</TableHead>
                            <TableHead className="min-w-[150px]">Origin</TableHead>
                            <TableHead className="min-w-[150px]">HS Code</TableHead>
                            <TableHead className="min-w-[120px]">UOM</TableHead>
                            <TableHead className="min-w-[100px]">Qty</TableHead>
                            <TableHead className="min-w-[150px]">Unit Price ({currency})</TableHead>
                            <TableHead className="min-w-[150px]">Total ({currency})</TableHead>
                            <TableHead className="text-right min-w-[80px]">Action</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {state.items.map((item, index) => (
                            <TableRow key={item.id}>
                                <TableCell><Input value={item.itemCode || ''} onChange={e => dispatch({type: 'UPDATE_ITEM', index, field: 'itemCode', value: e.target.value})} disabled={!isEditable} placeholder="e.g. SKU-123"/></TableCell>
                                <TableCell>
                                    <Textarea value={item.description || ''} onChange={e => dispatch({type: 'UPDATE_ITEM', index, field: 'description', value: e.target.value})} disabled={!isEditable} className="min-h-[40px] h-auto resize-y" rows={1} placeholder="Enter item description/model"/>
                                </TableCell>
                                <TableCell><Input value={item.countryOfOrigin || ''} onChange={e => dispatch({type: 'UPDATE_ITEM', index, field: 'countryOfOrigin', value: e.target.value})} disabled={!isEditable} placeholder="e.g. China"/></TableCell>
                                <TableCell><Input value={item.hsCode || ''} onChange={e => dispatch({type: 'UPDATE_ITEM', index, field: 'hsCode', value: e.target.value})} disabled={!isEditable} /></TableCell>
                                <TableCell>
                                    <Select value={item.uom || ''} onValueChange={(value) => dispatch({type: 'UPDATE_ITEM', index, field: 'uom', value})} disabled={!isEditable}>
                                        <SelectTrigger><SelectValue placeholder="Select UOM" /></SelectTrigger>
                                        <SelectContent>{(settings.uomOptions || []).map(uom => (<SelectItem key={uom} value={uom}>{uom}</SelectItem>))}</SelectContent>
                                    </Select>
                                </TableCell>
                                <TableCell><Input type="number" value={item.quantity} onChange={e => dispatch({type: 'UPDATE_ITEM', index, field: 'quantity', value: Number(e.target.value)})} disabled={!isEditable} /></TableCell>
                                <TableCell><Input type="number" value={item.unitPrice} onChange={e => dispatch({type: 'UPDATE_ITEM', index, field: 'unitPrice', value: Number(e.target.value)})} disabled={!isEditable} /></TableCell>
                                <TableCell>{(item.totalPrice).toFixed(2)}</TableCell>
                                <TableCell className="text-right">
                                    <Button size="icon" variant="ghost" onClick={() => dispatch({type: 'REMOVE_ITEM', index})} disabled={!isEditable || state.items.length <= 1}>
                                        <Trash2 className="h-4 w-4 text-destructive" />
                                    </Button>
                                </TableCell>
                            </TableRow>
                        ))}
                    </TableBody>
                </Table>
            </div>
            <Button variant="outline" size="sm" onClick={() => dispatch({type: 'ADD_ITEM'})} disabled={!isEditable} className="mt-4"><PlusCircle className="mr-2 h-4 w-4" /> Add Item</Button>

            <div className="mt-6 pt-6 border-t">
                <h3 className="text-lg font-semibold mb-2">Commercial Terms</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                     <div className="space-y-2">
                        <Label htmlFor="currency">Currency</Label>
                        <Select value={state.commercialTerms.currency || ''} onValueChange={(value) => dispatch({type: 'UPDATE_TERMS', field: 'currency', value})} disabled={!isEditable}>
                            <SelectTrigger id="currency"><SelectValue placeholder="e.g., USD" /></SelectTrigger>
                            <SelectContent>{(settings.currencies || []).map(c => (<SelectItem key={c} value={c}><Coins className="inline-block mr-2 h-4 w-4"/>{c}</SelectItem>))}</SelectContent>
                        </Select>
                    </div>
                    <div className="space-y-2">
                        <Label htmlFor="deliveryMethod">Delivery Method</Label>
                        <Select value={state.commercialTerms.deliveryMethod || ''} onValueChange={(value) => dispatch({type: 'UPDATE_TERMS', field: 'deliveryMethod', value})} disabled={!isEditable}>
                            <SelectTrigger id="deliveryMethod"><SelectValue placeholder="e.g., Sea, Air" /></SelectTrigger>
                            <SelectContent>{(settings.deliveryMethods || []).map(method => (<SelectItem key={method} value={method}><DeliveryMethodIcon method={method} />{method}</SelectItem>))}</SelectContent>
                        </Select>
                    </div>
                    <div className="space-y-2">
                        <Label htmlFor="deliveryTerm">Delivery Term</Label>
                        <Select value={state.commercialTerms.deliveryTerm || ''} onValueChange={(value) => dispatch({type: 'UPDATE_TERMS', field: 'deliveryTerm', value})} disabled={!isEditable}>
                            <SelectTrigger id="deliveryTerm"><SelectValue placeholder="e.g., FOB, CIF" /></SelectTrigger>
                            <SelectContent>{(settings.deliveryTerms || []).map(term => (<SelectItem key={term} value={term}>{term}</SelectItem>))}</SelectContent>
                        </Select>
                    </div>
                    <div className="space-y-2">
                        <Label htmlFor="paymentTerm">Payment Term</Label>
                        <Select value={state.commercialTerms.paymentTerm || ''} onValueChange={(value) => dispatch({type: 'UPDATE_TERMS', field: 'paymentTerm', value})} disabled={!isEditable}>
                            <SelectTrigger id="paymentTerm"><SelectValue placeholder="e.g., Net 30, L/C" /></SelectTrigger>
                            <SelectContent>{(settings.paymentTerms || []).map(term => (<SelectItem key={term} value={term}>{term}</SelectItem>))}</SelectContent>
                        </Select>
                    </div>
                    {state.commercialTerms.paymentTerm === 'INSTALLMENTS' && (
                        <div className="space-y-2 md:col-span-2">
                            <Label htmlFor="installmentDetails">Installment Plan</Label>
                            <Textarea id="installmentDetails" value={state.commercialTerms.installmentDetails || ''} onChange={e => dispatch({type: 'UPDATE_TERMS', field: 'installmentDetails', value: e.target.value})} disabled={!isEditable} placeholder="e.g., 30% advance, 70% before shipping."/>
                        </div>
                    )}
                    <div className="space-y-2">
                        <Label htmlFor="portOfLoading">Port of Loading</Label>
                        <Input id="portOfLoading" value={state.commercialTerms.portOfLoading || ''} onChange={e => dispatch({type: 'UPDATE_TERMS', field: 'portOfLoading', value: e.target.value})} disabled={!isEditable} placeholder="e.g., Alexandria Port"/>
                    </div>
                    <div className="space-y-2">
                        <Label htmlFor="portOfDischarge">Port of Discharge</Label>
                        <Input id="portOfDischarge" value={state.commercialTerms.portOfDischarge || ''} onChange={e => dispatch({type: 'UPDATE_TERMS', field: 'portOfDischarge', value: e.target.value})} disabled={!isEditable} placeholder="e.g., Jeddah Port"/>
                    </div>
                    <div className="space-y-2">
                        <Label htmlFor="quoteValidity">Quotation Validity</Label>
                        <Input id="quoteValidity" value={state.commercialTerms.quoteValidity || ''} onChange={e => dispatch({type: 'UPDATE_TERMS', field: 'quoteValidity', value: e.target.value})} disabled={!isEditable} placeholder="e.g., 30 Days"/>
                    </div>
                </div>
                 <div className="mt-4 space-y-2">
                    <Label htmlFor="remarks">Other Remarks / Conditions</Label>
                    <Textarea id="remarks" value={state.commercialTerms.remarks || ''} onChange={e => dispatch({type: 'UPDATE_TERMS', field: 'remarks', value: e.target.value})} disabled={!isEditable} placeholder="Enter any additional terms or notes here..."/>
                </div>
            </div>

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
                    <div className="flex justify-end items-center gap-4 pt-2 border-t"><Label className="text-lg">Net Total</Label><span className="font-bold text-lg w-32 text-left">{currency} {netTotal.toFixed(2)}</span></div>
                </div>
            </div>

            <QuotationActions
                order={order}
                state={state}
                netTotal={netTotal}
                itemsSubTotal={itemsSubTotal}
                expensesTotal={expensesTotal}
                subTotal={subTotal}
                onSave={handleSaveItems}
                onQuotationConfirmed={onQuotationConfirmed}
                onNavigate={onNavigate}
            />
        </div>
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
            margin: [40, 40, 40, 40], autoPaging: 'text', width: 515, windowWidth: 794
        });
    };

    if (docs.length === 0) return null;

    return (
        <>
            <div className="mt-6 pt-6 border-t">
                <h3 className="text-lg font-semibold mb-2">Generated Quotations</h3>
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
                        {selectedDoc && <div className="prose prose-sm dark:prose-invert max-w-none" dangerouslySetInnerHTML={{ __html: selectedDoc.content }} />}
                    </div>
                </DialogContent>
            </Dialog>
        </>
    );
}

interface QuotationActionsProps {
    order: ExportOrderWithClient;
    state: FormState;
    netTotal: number;
    itemsSubTotal: number;
    expensesTotal: number;
    subTotal: number;
    onSave: () => Promise<{ success: boolean; data: Partial<ExportOrderData> }>;
    onQuotationConfirmed: (order: ExportOrderWithClient) => void;
    onNavigate: (tab: 'details' | 'quotation' | 'pi' | 'sales-order' | 'workflow' | 'documents') => void;
}

function QuotationActions({ order, state, netTotal, itemsSubTotal, expensesTotal, subTotal, onSave, onQuotationConfirmed, onNavigate }: QuotationActionsProps) {
    const { toast } = useToast();
    const [generatedQuotation, setGeneratedQuotation] = useState<GeneratedDocument | null>(null);
    const [isPreviewOpen, setIsPreviewOpen] = useState(false);
    const [isShareDialogOpen, setShareDialogOpen] = useState(false);
    const [sharableLink, setSharableLink] = useState('');
    const [isCopied, setIsCopied] = useState(false);

    const [isGenerating, startGeneratingTransition] = useTransition();
    const [isSaving, startSavingTransition] = useTransition();
    const [isConfirming, startConfirmingTransition] = useTransition();
    const [isUnconfirming, startUnconfirmingTransition] = useTransition();
    const [isSharing, startSharingTransition] = useTransition();
    
    const [dataForGen, setDataForGen] = useState<Partial<ExportOrderData> | null>(null);

    const handleGeneratePreview = async () => {
        startGeneratingTransition(async () => {
            const saveResult = await onSave();
            if (!saveResult.success) {
                toast({ variant: 'destructive', title: 'Save Failed', description: 'Could not save items before generating preview. Please check for errors.'})
                return;
            }

            const currentDataForGen = {
                ...order.data,
                ...saveResult.data,
                items: state.items,
                ...state.commercialTerms,
                additionalExpenses: state.additionalExpenses,
                discountPercentage: state.discountPercentage,
                discountAmount: state.discountAmount,
                itemsSubTotal,
                expensesTotal,
                subTotal,
                netTotal
            };
            setDataForGen(currentDataForGen); 

            const result = await generateQuotationPreviewAction(order.id, currentDataForGen);

            if (result.success && result.document) {
                setGeneratedQuotation(result.document);
                setIsPreviewOpen(true);
            } else {
                toast({ variant: 'destructive', title: 'Preview Failed', description: result.message || "Could not generate quotation preview." });
            }
        });
    }

    const handleSaveQuotation = async () => {
        if (!generatedQuotation || !dataForGen) {
            toast({ variant: 'destructive', title: 'Save Failed', description: 'No quotation data to save.' });
            return;
        }
        startSavingTransition(async () => {
            const result = await saveQuotationAction(order.id, dataForGen, generatedQuotation);
            if (result.success) {
                toast({ title: 'Quotation Saved', description: result.message });
                setIsPreviewOpen(false);
            } else {
                toast({ variant: 'destructive', title: 'Save Failed', description: result.message });
            }
        });
    }

    const handleConfirmQuotation = async () => {
        startConfirmingTransition(async () => {
            const result = await confirmQuotationAction(order.id);
            if (result.success) {
                toast({ title: "Quotation Confirmed", description: "The order is now ready for the workflow." });
                onQuotationConfirmed({ ...order, status: 'Confirmed' });
            } else {
                toast({ variant: 'destructive', title: 'Confirmation Failed', description: result.message });
            }
        });
    }

    const handleUnconfirmQuotation = async () => {
        startUnconfirmingTransition(async () => {
            const result = await unconfirmQuotationAction(order.id);
             if (result.success) {
                toast({ title: "Order Reverted", description: "The order status has been reverted to 'Quoted'." });
            } else {
                toast({ variant: 'destructive', title: 'Action Failed', description: result.message });
            }
        });
    }
    
    const handleDownloadPdf = () => {
        if (!generatedQuotation) return;
        const doc = new jsPDF({ orientation: 'p', unit: 'pt', format: 'a4' });
        doc.html(generatedQuotation.content, {
            callback: (doc) => doc.save(generatedQuotation.fileName),
            margin: [40, 40, 40, 40], autoPaging: 'text', width: 515, windowWidth: 794
        });
    };
    
    const handleShareClick = () => {
        startSharingTransition(async () => {
            const result = await createSharableQuotationLinkAction(order.id);
            if (result.success && result.token) {
                const baseUrl = window.location.origin;
                const fullLink = `${baseUrl}/quote/${result.token}`;
                setSharableLink(fullLink);
                setShareDialogOpen(true);
                setIsCopied(false);
            } else {
                toast({ variant: 'destructive', title: 'Sharing Failed', description: result.message });
            }
        });
    };
    
    const copyToClipboard = () => {
        navigator.clipboard.writeText(sharableLink);
        setIsCopied(true);
        setTimeout(() => setIsCopied(false), 2000); 
    };

    return (
        <>
            <div className="flex justify-end gap-4 mt-6 pt-6 border-t">
                {order.status === 'Draft' && <>
                    <Button variant="secondary" onClick={onSave}>Save Changes</Button>
                    <Button onClick={handleGeneratePreview} disabled={isGenerating}>
                        {isGenerating && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                        <FileSignature className="mr-2 h-4 w-4" /> Generate Quotation
                    </Button>
                </>}
                {order.status === 'Quoted' && (
                    <div className="flex w-full justify-between items-center">
                        <div>
                            <Button variant="secondary" onClick={handleGeneratePreview} disabled={isGenerating}>
                                {isGenerating && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                                <RefreshCcw className="mr-2 h-4 w-4" /> Generate Updated Quotation
                            </Button>
                            <Button variant="outline" className="ml-2" onClick={handleShareClick} disabled={isSharing}>
                                {isSharing && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                                <Share2 className="mr-2 h-4 w-4"/> Share
                            </Button>
                        </div>
                        <Button onClick={handleConfirmQuotation} disabled={isConfirming}>
                            {isConfirming && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                            <CheckCircle className="mr-2 h-4 w-4"/> Mark as Confirmed & Proceed to PI
                        </Button>
                    </div>
                )}
                {order.status === 'Confirmed' && (
                    <div className="flex w-full justify-end items-center">
                        <Button variant="destructive" onClick={handleUnconfirmQuotation} disabled={isUnconfirming}>
                            {isUnconfirming && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                            <RotateCcw className="mr-2 h-4 w-4" /> Revert to Quoted
                        </Button>
                    </div>
                )}
            </div>
            
            <Dialog open={isPreviewOpen} onOpenChange={setIsPreviewOpen}>
                <DialogContent className="max-w-4xl h-[90vh]">
                    <DialogHeader>
                        <DialogTitle>{generatedQuotation?.docType}</DialogTitle>
                        <DialogDescription>{generatedQuotation?.fileName}</DialogDescription>
                    </DialogHeader>
                    <div className="h-full overflow-auto border rounded-md bg-white dark:bg-gray-800">
                        {isGenerating && !generatedQuotation ? (
                            <div className="flex items-center justify-center h-full"><Loader2 className="h-8 w-8 animate-spin text-primary"/><p className="ml-4 text-lg">Generating Preview...</p></div>
                        ) : generatedQuotation ? (
                            <div className="prose prose-sm dark:prose-invert max-w-none" dangerouslySetInnerHTML={{ __html: generatedQuotation.content }}/>
                        ) : (
                            <div className="flex items-center justify-center h-full"><p>No preview available.</p></div>
                        )}
                    </div>
                    <DialogFooter>
                        <Button variant="outline" onClick={handleDownloadPdf}><Printer className="mr-2 h-4 w-4"/> Download as PDF</Button>
                        <Button onClick={handleSaveQuotation} disabled={isSaving || isGenerating}>{isSaving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}<Save className="mr-2 h-4 w-4" /> Save Quotation</Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            <Dialog open={isShareDialogOpen} onOpenChange={setShareDialogOpen}>
                <DialogContent className="sm:max-w-lg">
                    <DialogHeader>
                        <DialogTitle className="flex items-center gap-3 text-xl font-headline">
                            <Share2 className="h-6 w-6 text-primary"/> Shareable Quotation Link
                        </DialogTitle>
                        <DialogDescription>
                            Copy this secure link and send it to your client. The link will expire based on the quotation's validity period.
                        </DialogDescription>
                    </DialogHeader>
                    <div className="mt-4 flex flex-col gap-4">
                        <div className="flex items-center space-x-2">
                            <Input id="link" value={sharableLink} readOnly className="font-mono text-sm h-10 flex-1" />
                            <Button type="button" size="icon" onClick={copyToClipboard} className="w-10 h-10">
                                <span className="sr-only">Copy</span>
                                {isCopied ? <CopyCheck className="h-5 w-5" /> : <Clipboard className="h-5 w-5" />}
                            </Button>
                        </div>
                        {isCopied && <p className="text-sm text-green-600 animate-in fade-in">Copied to clipboard!</p>}
                    </div>
                    <DialogFooter className="mt-4">
                        <Button type="button" onClick={() => setShareDialogOpen(false)}>Done</Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </>
    )
}

export function OrderQuotation({ order, settings, onOrderUpdate, onQuotationConfirmed, onNavigate }: OrderQuotationFormProps) {
    const generatedQuotations = order.generatedDocuments.filter(doc => doc.docType === 'Quotation');
    const isNextDisabled = order.status === 'Draft';
    
    return (
        <Card className="mt-4">
             <CardHeader>
                <CardTitle>Quotation Details</CardTitle>
                <CardDescription>
                    Manage items and commercial terms for this order. Once the quotation is generated, the order status will be updated to "Quoted".
                </CardDescription>
            </CardHeader>
            <CardContent>
                <OrderQuotationForm 
                    order={order} 
                    settings={settings} 
                    onOrderUpdate={onOrderUpdate} 
                    onQuotationConfirmed={onQuotationConfirmed} 
                    onNavigate={onNavigate}
                />
                <GeneratedDocsViewer docs={generatedQuotations} />
            </CardContent>
            <CardFooter className="flex justify-between pt-4 border-t">
                <Button variant="outline" onClick={() => onNavigate('details')}>
                    <ChevronLeft className="mr-2 h-4 w-4" /> Previous: Details
                </Button>
                <Button onClick={() => onNavigate('pi')} disabled={isNextDisabled}>
                    Next: Proforma Invoice <ChevronRight className="ml-2 h-4 w-4" />
                </Button>
            </CardFooter>
        </Card>
    );
}
