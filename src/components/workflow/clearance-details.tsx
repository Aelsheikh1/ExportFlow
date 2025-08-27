
"use client"

import { useState } from 'react';
import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { useToast } from "@/hooks/use-toast";
import { Loader2, Save, Calendar as CalendarIcon, Send } from 'lucide-react';
import type { ExportOrderWithClient, PaymentLetterWithDetails } from '@/lib/types';
import { updateOrderDataAction } from '@/app/actions';
import { Popover, PopoverContent, PopoverTrigger } from '../ui/popover';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from '@/lib/utils';
import { format } from 'date-fns';
import { Calendar } from '../ui/calendar';
import { PaymentLetterDialog } from '../payment-letters/payment-letter-dialog';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '../ui/tooltip';
import { Textarea } from '../ui/textarea';

const clearanceSchema = z.object({
  clearanceCompany: z.string().optional(),
  clearanceCost: z.coerce.number().optional(),
  clearanceCurrency: z.string().optional(),
  customsClearedDate: z.date().optional(),
  brokerDocumentsSentDate: z.date().optional(),
  shipmentCertificateOpeningDate: z.date().optional(),
  initialInspectionDate: z.date().optional(),
  brokerSettlementReceivedDate: z.date().optional(),
  form13ReceivedDate: z.date().optional(),
  form13SentToAccountingDate: z.date().optional(),
  clearanceRemarks: z.string().optional(),
});

type ClearanceFormValues = z.infer<typeof clearanceSchema>;

interface ClearanceDetailsProps {
    order: ExportOrderWithClient;
    onDataChange: (data: Partial<ExportOrderWithClient['data']>) => void;
    onAddToCalendar: (date: Date | undefined, title: string) => void;
}

export function ClearanceDetails({ order, onDataChange, onAddToCalendar }: ClearanceDetailsProps) {
    const { toast } = useToast();
    const [isPending, startTransition] = useState(false);
    const [isLetterOpen, setIsLetterOpen] = useState(false);

    const form = useForm<ClearanceFormValues>({
        resolver: zodResolver(clearanceSchema),
        defaultValues: {
            clearanceCompany: order.data.clearanceCompany || '',
            clearanceCost: order.data.clearanceCost || undefined,
            clearanceCurrency: order.data.clearanceCurrency || order.data.currency,
            customsClearedDate: order.data.customsClearedDate ? new Date(order.data.customsClearedDate) : undefined,
            brokerDocumentsSentDate: order.data.brokerDocumentsSentDate ? new Date(order.data.brokerDocumentsSentDate) : undefined,
            shipmentCertificateOpeningDate: order.data.shipmentCertificateOpeningDate ? new Date(order.data.shipmentCertificateOpeningDate) : undefined,
            initialInspectionDate: order.data.initialInspectionDate ? new Date(order.data.initialInspectionDate) : undefined,
            brokerSettlementReceivedDate: order.data.brokerSettlementReceivedDate ? new Date(order.data.brokerSettlementReceivedDate) : undefined,
            form13ReceivedDate: order.data.form13ReceivedDate ? new Date(order.data.form13ReceivedDate) : undefined,
            form13SentToAccountingDate: order.data.form13SentToAccountingDate ? new Date(order.data.form13SentToAccountingDate) : undefined,
            clearanceRemarks: order.data.clearanceRemarks || '',
        },
    });

    const onSubmit = (values: ClearanceFormValues) => {
        const dataToSave = {
            ...values,
            customsClearedDate: values.customsClearedDate ? format(values.customsClearedDate, 'yyyy-MM-dd HH:mm:ss') : undefined,
            brokerDocumentsSentDate: values.brokerDocumentsSentDate ? format(values.brokerDocumentsSentDate, 'yyyy-MM-dd HH:mm:ss') : undefined,
            shipmentCertificateOpeningDate: values.shipmentCertificateOpeningDate ? format(values.shipmentCertificateOpeningDate, 'yyyy-MM-dd HH:mm:ss') : undefined,
            initialInspectionDate: values.initialInspectionDate ? format(values.initialInspectionDate, 'yyyy-MM-dd HH:mm:ss') : undefined,
            brokerSettlementReceivedDate: values.brokerSettlementReceivedDate ? format(values.brokerSettlementReceivedDate, 'yyyy-MM-dd HH:mm:ss') : undefined,
            form13ReceivedDate: values.form13ReceivedDate ? format(values.form13ReceivedDate, 'yyyy-MM-dd HH:mm:ss') : undefined,
            form13SentToAccountingDate: values.form13SentToAccountingDate ? format(values.form13SentToAccountingDate, 'yyyy-MM-dd HH:mm:ss') : undefined,
        }
        
        startTransition(true);
        updateOrderDataAction(order.id, dataToSave).then(result => {
            if (result.success) {
                toast({ title: "Success", description: "Clearance details have been updated." });
                onDataChange(dataToSave);
            } else {
                toast({ variant: "destructive", title: "Error", description: result.message });
            }
        }).finally(() => startTransition(false));
    };

    const handleLetterSuccess = (letter: PaymentLetterWithDetails) => {
        toast({
            title: "Payment Letter Created",
            description: `Letter #${letter.letterNumber} for clearance costs created successfully.`
        })
    }

    const DateField = ({ name, label }: { name: keyof ClearanceFormValues, label: string }) => (
        <div className="space-y-2">
            <Label>{label}</Label>
            <div className="flex items-center gap-2">
                <Controller
                    control={form.control}
                    name={name as any}
                    render={({ field }) => (
                        <Popover>
                            <PopoverTrigger asChild>
                                <Button variant={"outline"} className={cn("w-full justify-start text-left font-normal", !field.value && "text-muted-foreground")}>
                                    <CalendarIcon className="mr-2 h-4 w-4" />
                                    {field.value ? format(field.value, "PPP") : <span>Pick a date</span>}
                                </Button>
                            </PopoverTrigger>
                            <PopoverContent className="w-auto p-0"><Calendar mode="single" selected={field.value} onSelect={field.onChange} initialFocus /></PopoverContent>
                        </Popover>
                    )}
                />
                 <TooltipProvider><Tooltip>
                    <TooltipTrigger asChild>
                         <Button type="button" size="icon" variant="secondary" onClick={() => onAddToCalendar(form.watch(name) as Date, label)} disabled={!form.watch(name)}>
                            <CalendarIcon className="h-4 w-4" />
                        </Button>
                    </TooltipTrigger>
                    <TooltipContent><p>Add to Calendar</p></TooltipContent>
                </Tooltip></TooltipProvider>
            </div>
        </div>
    );

    return (
        <>
        <Card>
            <CardHeader>
                <CardTitle>Clearance Details</CardTitle>
                <CardDescription>Enter details related to customs clearance for this order.</CardDescription>
            </CardHeader>
            <CardContent>
                <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div className="space-y-2">
                            <Label htmlFor="clearanceCompany">Clearance Company</Label>
                            <Input id="clearanceCompany" {...form.register('clearanceCompany')} />
                        </div>
                        <div className="space-y-2">
                            <Label>Clearance Cost</Label>
                             <div className="flex gap-2">
                                <Input id="clearanceCost" type="number" step="0.01" {...form.register('clearanceCost')} placeholder="e.g. 500.00" />
                                <Controller
                                    control={form.control}
                                    name="clearanceCurrency"
                                    render={({ field }) => (
                                        <Select onValueChange={field.onChange} value={field.value}>
                                            <SelectTrigger className="w-[120px]"><SelectValue /></SelectTrigger>
                                            <SelectContent>
                                                <SelectItem value="USD">USD</SelectItem>
                                                <SelectItem value="EUR">EUR</SelectItem>
                                                <SelectItem value="EGP">EGP</SelectItem>
                                            </SelectContent>
                                        </Select>
                                    )}
                                />
                            </div>
                        </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                        <DateField name="brokerDocumentsSentDate" label="Broker Docs Sent Date"/>
                        <DateField name="shipmentCertificateOpeningDate" label="Certificate Opening Date"/>
                        <DateField name="initialInspectionDate" label="Initial Inspection Date"/>
                        <DateField name="brokerSettlementReceivedDate" label="Broker Settlement Rcvd Date"/>
                        <DateField name="form13ReceivedDate" label="Form 13 Received Date"/>
                        <DateField name="form13SentToAccountingDate" label="Form 13 to Accounting Date"/>
                        <DateField name="customsClearedDate" label="Customs Cleared Date"/>
                    </div>
                    
                    <div className="space-y-2 pt-4 border-t">
                        <Label htmlFor="clearanceRemarks">Remarks</Label>
                        <Textarea id="clearanceRemarks" {...form.register('clearanceRemarks')} placeholder="Add any notes related to customs clearance..." />
                    </div>

                    <div className="flex justify-end gap-4">
                         <Button type="button" variant="outline" onClick={() => setIsLetterOpen(true)}>
                            <Send className="mr-2 h-4 w-4" /> Request Payment
                        </Button>
                        <Button type="submit" disabled={isPending}>
                            {isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                            <Save className="mr-2 h-4 w-4" /> Save Clearance Details
                        </Button>
                    </div>
                </form>
            </CardContent>
        </Card>
         <PaymentLetterDialog
            isOpen={isLetterOpen}
            onOpenChange={setIsLetterOpen}
            onSuccess={handleLetterSuccess}
            user={null}
            defaultValues={{
                orderId: order.id,
                beneficiaries: [{
                    name: form.getValues('clearanceCompany') || '',
                    amount: form.getValues('clearanceCost') || 0,
                    currency: form.getValues('clearanceCurrency') as 'USD' | 'EUR' | 'EGP' || 'USD',
                    purpose: 'Clearance',
                    dueDate: new Date(),
                    paymentMethod: 'Bank Transfer'
                }]
            }}
        />
        </>
    );
}
