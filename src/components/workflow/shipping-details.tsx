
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
import { Loader2, Save, Calendar as CalendarIcon, Send, CheckCircle } from 'lucide-react';
import type { ExportOrderWithClient, PaymentLetterWithDetails } from '@/lib/types';
import { updateOrderDataAction, completeOrderAction } from '@/app/actions';
import { Popover, PopoverContent, PopoverTrigger } from '../ui/popover';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from '@/lib/utils';
import { format } from 'date-fns';
import { Calendar } from '../ui/calendar';
import { PaymentLetterDialog } from '../payment-letters/payment-letter-dialog';
import { Separator } from '../ui/separator';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '../ui/tooltip';
import { Textarea } from '../ui/textarea';

const shippingSchema = z.object({
  carrierName: z.string().optional(),
  freightForwarderName: z.string().optional(),
  shippingLine: z.string().optional(),
  vesselNumber: z.string().optional(),
  billOfLadingNumber: z.string().optional(),
  shippedDate: z.date().optional(),
  arrivalDate: z.date().optional(),
  shippingCost: z.coerce.number().optional(),
  shippingCurrency: z.string().optional(),
  pickupBookingDate: z.date().optional(),
  actualPickupDate: z.date().optional(),
  arrivalAtPolDate: z.date().optional(),
  nafezaSubmissionDate: z.date().optional(),
  shipmentOnBoardDate: z.date().optional(),
  shippingRemarks: z.string().optional(),
});

type ShippingFormValues = z.infer<typeof shippingSchema>;

interface ShippingDetailsProps {
    order: ExportOrderWithClient;
    onDataChange: (data: Partial<ExportOrderWithClient['data']>) => void;
    onAddToCalendar: (date: Date | undefined, title: string) => void;
}

export function ShippingDetails({ order, onDataChange, onAddToCalendar }: ShippingDetailsProps) {
    const { toast } = useToast();
    const [isSaving, startSavingTransition] = useState(false);
    const [isCompleting, startCompletingTransition] = useState(false);
    const [isLetterOpen, setIsLetterOpen] = useState(false);

    const form = useForm<ShippingFormValues>({
        resolver: zodResolver(shippingSchema),
        defaultValues: {
            carrierName: order.data.carrierName || '',
            freightForwarderName: order.data.freightForwarderName || '',
            shippingLine: order.data.shippingLine || '',
            vesselNumber: order.data.vesselNumber || '',
            billOfLadingNumber: order.data.billOfLadingNumber || '',
            shippedDate: order.data.shippedDate ? new Date(order.data.shippedDate) : undefined,
            arrivalDate: order.data.arrivalDate ? new Date(order.data.arrivalDate) : undefined,
            shippingCost: order.data.shippingCost || undefined,
            shippingCurrency: order.data.shippingCurrency || order.data.currency,
            pickupBookingDate: order.data.pickupBookingDate ? new Date(order.data.pickupBookingDate) : undefined,
            actualPickupDate: order.data.actualPickupDate ? new Date(order.data.actualPickupDate) : undefined,
            arrivalAtPolDate: order.data.arrivalAtPolDate ? new Date(order.data.arrivalAtPolDate) : undefined,
            nafezaSubmissionDate: order.data.nafezaSubmissionDate ? new Date(order.data.nafezaSubmissionDate) : undefined,
            shipmentOnBoardDate: order.data.shipmentOnBoardDate ? new Date(order.data.shipmentOnBoardDate) : undefined,
            shippingRemarks: order.data.shippingRemarks || '',
        },
    });

    const onSubmit = (values: ShippingFormValues) => {
        const dataToSave = {
            ...values,
            shippedDate: values.shippedDate ? format(values.shippedDate, 'yyyy-MM-dd HH:mm:ss') : undefined,
            arrivalDate: values.arrivalDate ? format(values.arrivalDate, 'yyyy-MM-dd HH:mm:ss') : undefined,
            pickupBookingDate: values.pickupBookingDate ? format(values.pickupBookingDate, 'yyyy-MM-dd HH:mm:ss') : undefined,
            actualPickupDate: values.actualPickupDate ? format(values.actualPickupDate, 'yyyy-MM-dd HH:mm:ss') : undefined,
            arrivalAtPolDate: values.arrivalAtPolDate ? format(values.arrivalAtPolDate, 'yyyy-MM-dd HH:mm:ss') : undefined,
            nafezaSubmissionDate: values.nafezaSubmissionDate ? format(values.nafezaSubmissionDate, 'yyyy-MM-dd HH:mm:ss') : undefined,
            shipmentOnBoardDate: values.shipmentOnBoardDate ? format(values.shipmentOnBoardDate, 'yyyy-MM-dd HH:mm:ss') : undefined,
        };

        startSavingTransition(true);
        updateOrderDataAction(order.id, dataToSave).then(result => {
            if (result.success) {
                toast({ title: "Success", description: "Shipping details have been updated." });
                onDataChange(dataToSave);
            } else {
                toast({ variant: "destructive", title: "Error", description: result.message });
            }
        }).finally(() => startSavingTransition(false));
    };

    const handleLetterSuccess = (letter: PaymentLetterWithDetails) => {
        toast({
            title: "Payment Letter Created",
            description: `Letter #${letter.letterNumber} for shipping costs created successfully.`
        })
    }
    
    const handleCompleteOrder = () => {
        startCompletingTransition(true);
        completeOrderAction(order.id).then(result => {
            if (result.success) {
                toast({ title: "Order Completed", description: "The order has been marked as completed successfully." });
                // Revalidation will handle the UI update
            } else {
                 toast({ variant: "destructive", title: "Error", description: result.message });
            }
        }).finally(() => startCompletingTransition(false));
    };

    const DateField = ({ name, label }: { name: keyof ShippingFormValues, label: string }) => (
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
            <TooltipTrigger asChild><Button type="button" size="icon" variant="secondary" onClick={() => onAddToCalendar(form.watch(name) as Date, label)} disabled={!form.watch(name)}><CalendarIcon className="h-4 w-4" /></Button></TooltipTrigger>
            <TooltipContent><p>Add to Calendar</p></TooltipContent>
          </Tooltip></TooltipProvider>
        </div>
      </div>
    );

    return (
        <>
        <Card>
            <CardHeader>
                <CardTitle>Shipping & Logistics Details</CardTitle>
                <CardDescription>Enter all relevant shipping information for this order. This information will update the Digital Twin timeline.</CardDescription>
            </CardHeader>
            <CardContent>
                <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div className="space-y-2">
                            <Label htmlFor="carrierName">Carrier Name</Label>
                            <Input id="carrierName" {...form.register('carrierName')} />
                        </div>
                         <div className="space-y-2">
                            <Label htmlFor="freightForwarderName">Freight Forwarder Name</Label>
                            <Input id="freightForwarderName" {...form.register('freightForwarderName')} />
                        </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                       <div className="space-y-2">
                            <Label htmlFor="shippingLine">Shipping Line</Label>
                            <Input id="shippingLine" {...form.register('shippingLine')} />
                        </div>
                         <div className="space-y-2">
                            <Label htmlFor="vesselNumber">Vessel/Voyage Number</Label>
                            <Input id="vesselNumber" {...form.register('vesselNumber')} />
                        </div>
                    </div>
                    
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div className="space-y-2">
                            <Label htmlFor="billOfLadingNumber">Bill of Lading (B/L) Number</Label>
                            <Input id="billOfLadingNumber" {...form.register('billOfLadingNumber')} />
                        </div>
                        <div className="space-y-2">
                            <Label>Shipping Cost</Label>
                             <div className="flex gap-2">
                                <Input id="shippingCost" type="number" step="0.01" {...form.register('shippingCost')} placeholder="e.g. 1500.00" />
                                <Controller
                                    control={form.control}
                                    name="shippingCurrency"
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
                        <DateField name="pickupBookingDate" label="Pickup Booking Date"/>
                        <DateField name="actualPickupDate" label="Actual Pickup Date"/>
                        <DateField name="arrivalAtPolDate" label="Arrival at POL Date"/>
                        <DateField name="nafezaSubmissionDate" label="Nafeza Submission Date"/>
                        <DateField name="shipmentOnBoardDate" label="Shipment on Board Date"/>
                        <DateField name="shippedDate" label="Estimated Departure (ETD)"/>
                        <DateField name="arrivalDate" label="Estimated Arrival (ETA)"/>
                    </div>

                    <div className="space-y-2 pt-4 border-t">
                        <Label htmlFor="shippingRemarks">Remarks</Label>
                        <Textarea id="shippingRemarks" {...form.register('shippingRemarks')} placeholder="Add any notes related to shipping..." />
                    </div>

                    <div className="flex justify-between items-center gap-4">
                        <Button type="button" variant="outline" onClick={() => setIsLetterOpen(true)}>
                            <Send className="mr-2 h-4 w-4" /> Request Payment
                        </Button>
                        <Button type="submit" disabled={isSaving}>
                            {isSaving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                            <Save className="mr-2 h-4 w-4" /> Save Shipping Details
                        </Button>
                    </div>
                </form>

                <Separator className="my-8" />
                
                <div>
                    <h3 className="font-semibold text-lg">Finalize Order</h3>
                    <p className="text-sm text-muted-foreground">Once the client has confirmed delivery of the goods, mark this order as completed.</p>
                     <Button 
                        onClick={handleCompleteOrder} 
                        disabled={isCompleting || order.status === 'Completed'}
                        className="mt-4"
                     >
                        {isCompleting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <CheckCircle className="mr-2 h-4 w-4" />}
                        {order.status === 'Completed' ? 'Order Already Completed' : 'Confirm Client Delivery'}
                     </Button>
                </div>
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
                    name: form.getValues('freightForwarderName') || form.getValues('shippingLine') || '',
                    amount: form.getValues('shippingCost') || 0,
                    currency: form.getValues('shippingCurrency') as 'USD' | 'EUR' | 'EGP' || 'USD',
                    purpose: 'Shipping',
                    dueDate: new Date(),
                    paymentMethod: 'Bank Transfer'
                }]
            }}
        />
        </>
    );
}
