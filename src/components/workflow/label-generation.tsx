
"use client"

import { useState } from 'react';
import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Loader2, Printer, Save, Calendar as CalendarIcon, CheckCircle, Package } from 'lucide-react';
import type { ExportOrderWithClient } from '@/lib/types';
import { useToast } from '@/hooks/use-toast';
import { updateOrderDataAction } from '@/app/actions';
import { Popover, PopoverContent, PopoverTrigger } from '../ui/popover';
import { Calendar } from '../ui/calendar';
import { cn } from '@/lib/utils';
import { format } from 'date-fns';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '../ui/tooltip';

const goodsPrepSchema = z.object({
  labelText: z.string().optional(),
  labelsPerPage: z.coerce.number().optional(),
  outOfProductionDate: z.date().optional(),
  clientLabelApprovalStatus: z.enum(['Pending', 'Approved', 'Changes Requested', 'Not Applicable']).optional(),
  goodsPrepRemarks: z.string().optional(),
});

type GoodsPrepFormValues = z.infer<typeof goodsPrepSchema>;


interface LabelGenerationProps {
    order: ExportOrderWithClient;
    onDataChange: (data: Partial<ExportOrderWithClient['data']>) => void;
    onAddToCalendar: (date: Date | undefined, title: string) => void;
}

export function LabelGeneration({ order, onDataChange, onAddToCalendar }: LabelGenerationProps) {
    const { toast } = useToast();
    const [isSaving, startSavingTransition] = useState(false);

    const form = useForm<GoodsPrepFormValues>({
        resolver: zodResolver(goodsPrepSchema),
        defaultValues: {
            labelText: order.data.labelText || `Order: ${order.orderCode}\nClient: ${order.clientName}\nDestination: ${order.destinationCountry}`,
            labelsPerPage: order.data.labelsPerPage || 8,
            outOfProductionDate: order.data.outOfProductionDate ? new Date(order.data.outOfProductionDate) : undefined,
            clientLabelApprovalStatus: order.data.clientLabelApprovalStatus || 'Not Applicable',
            goodsPrepRemarks: order.data.goodsPrepRemarks || '',
        },
    });

    const onSubmit = (values: GoodsPrepFormValues) => {
        const dataToSave = {
            ...values,
            outOfProductionDate: values.outOfProductionDate ? format(values.outOfProductionDate, 'yyyy-MM-dd HH:mm:ss') : undefined,
        };
        startSavingTransition(true);
        updateOrderDataAction(order.id, dataToSave).then(result => {
            if (result.success) {
                toast({ title: "Success", description: "Goods prep details have been updated." });
                onDataChange(dataToSave);
            } else {
                toast({ variant: "destructive", title: "Error", description: result.message });
            }
        }).finally(() => startSavingTransition(false));
    };

    const handlePrint = () => {
        const { labelText, labelsPerPage } = form.getValues();
        const printWindow = window.open('', '_blank');
        if (printWindow) {
            printWindow.document.write('<html><head><title>Print Labels</title>');
            printWindow.document.write(`
                <style>
                    body { margin: 1in; font-family: sans-serif; }
                    .page {
                        display: grid;
                        grid-template-columns: repeat(2, 1fr);
                        grid-template-rows: repeat(${labelsPerPage / 2}, 1fr);
                        gap: 10px;
                        width: 8.5in;
                        height: 11in;
                        page-break-after: always;
                    }
                    .label {
                        border: 1px dashed #ccc;
                        padding: 10px;
                        display: flex;
                        align-items: center;
                        justify-content: center;
                        text-align: center;
                        white-space: pre-wrap;
                        word-break: break-word;
                        font-size: 18px;
                        font-weight: bold;
                    }
                </style>
            `);
            printWindow.document.write('</head><body><div class="page">');
            for (let i = 0; i < labelsPerPage; i++) {
                printWindow.document.write(`<div class="label">${(labelText || '').replace(/\n/g, '<br>')}</div>`);
            }
            printWindow.document.write('</div></body></html>');
            printWindow.document.close();
            printWindow.print();
        }
    };
    
    return (
        <Card>
            <CardHeader>
                <CardTitle>Goods Preparation</CardTitle>
                <CardDescription>Manage production dates and generate labels for the shipment.</CardDescription>
            </CardHeader>
            <CardContent>
                 <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div className="space-y-2">
                            <Label>Out of Production Date</Label>
                             <div className="flex items-center gap-2">
                                <Controller
                                    control={form.control}
                                    name="outOfProductionDate"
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
                                            <Button type="button" size="icon" variant="secondary" onClick={() => onAddToCalendar(form.watch('outOfProductionDate'), 'Out of Production Date')} disabled={!form.watch('outOfProductionDate')}>
                                                <CalendarIcon className="h-4 w-4" />
                                            </Button>
                                        </TooltipTrigger>
                                        <TooltipContent><p>Add to Calendar</p></TooltipContent>
                                    </Tooltip>
                                </TooltipProvider>
                            </div>
                        </div>
                        <div className="space-y-2">
                             <Label>Client Label Approval</Label>
                            <Controller
                                control={form.control}
                                name="clientLabelApprovalStatus"
                                render={({ field }) => (
                                    <Select onValueChange={field.onChange} value={field.value}>
                                        <SelectTrigger><SelectValue/></SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="Not Applicable">Not Applicable</SelectItem>
                                            <SelectItem value="Pending">Pending</SelectItem>
                                            <SelectItem value="Approved">Approved</SelectItem>
                                            <SelectItem value="Changes Requested">Changes Requested</SelectItem>
                                        </SelectContent>
                                    </Select>
                                )}
                            />
                        </div>
                    </div>
                     <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-4 border-t">
                        <div className="md:col-span-2 space-y-2">
                            <Label htmlFor="label-text">Label Text</Label>
                            <Controller
                                control={form.control}
                                name="labelText"
                                render={({ field }) => (
                                    <Textarea id="label-text" {...field} className="min-h-[120px] font-mono text-sm" />
                                )}
                            />
                        </div>
                        <div className="space-y-2">
                            <Label htmlFor="labels-per-page">Labels per A4 Page</Label>
                             <Controller
                                control={form.control}
                                name="labelsPerPage"
                                render={({ field }) => (
                                    <Select value={String(field.value)} onValueChange={(val) => field.onChange(Number(val))}>
                                        <SelectTrigger id="labels-per-page"><SelectValue /></SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="2">2</SelectItem>
                                            <SelectItem value="4">4</SelectItem>
                                            <SelectItem value="8">8</SelectItem>
                                            <SelectItem value="10">10</SelectItem>
                                        </SelectContent>
                                    </Select>
                                )}
                            />
                            <div className="border rounded-md p-4 w-full h-32 bg-background relative mt-2">
                                <p className="text-xs absolute top-2 left-2 text-muted-foreground">Label Preview</p>
                                <div className="flex items-center justify-center h-full text-center">
                                    <p className="whitespace-pre-wrap font-bold text-lg">{form.watch('labelText')}</p>
                                </div>
                            </div>
                        </div>
                    </div>
                    <div className="space-y-2 pt-4 border-t">
                        <Label htmlFor="goodsPrepRemarks">Remarks</Label>
                        <Textarea id="goodsPrepRemarks" {...form.register('goodsPrepRemarks')} placeholder="Add any notes related to goods preparation..." />
                    </div>
                    <div className="flex justify-end gap-2">
                        <Button variant="outline" onClick={handlePrint}>
                            <Printer className="mr-2 h-4 w-4" /> Print Labels
                        </Button>
                        <Button type="submit" disabled={isSaving}>
                            {isSaving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                             <Save className="mr-2 h-4 w-4" /> Save Details
                        </Button>
                    </div>
                </form>
            </CardContent>
        </Card>
    );
}
