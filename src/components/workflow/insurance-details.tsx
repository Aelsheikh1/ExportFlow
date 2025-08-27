

"use client"

import { useTransition, useRef, useState } from 'react';
import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { useToast } from "@/hooks/use-toast";
import { Loader2, Save, Upload, Send } from 'lucide-react';
import type { ExportOrderWithClient, PaymentLetterWithDetails } from '@/lib/types';
import { updateOrderDataAction, uploadOrderDocumentAction } from '@/app/actions';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { PaymentLetterDialog } from '../payment-letters/payment-letter-dialog';
import { Textarea } from '../ui/textarea';

const insuranceSchema = z.object({
  insuranceProvider: z.string().optional(),
  insurancePolicyNumber: z.string().optional(),
  insuranceAmount: z.coerce.number().optional(),
  insuranceCurrency: z.string().optional(),
  insuranceRemarks: z.string().optional(),
});

type InsuranceFormValues = z.infer<typeof insuranceSchema>;

interface InsuranceDetailsProps {
    order: ExportOrderWithClient;
    onDataChange: (data: Partial<ExportOrderWithClient['data']>) => void;
}

function UploadSubmitButton({ isPending }: { isPending: boolean }) {
    return (
        <Button type="submit" disabled={isPending} className="w-full sm:w-auto">
            {isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Upload className="mr-2 h-4 w-4" />}
            Upload Certificate
        </Button>
    )
}

export function InsuranceDetails({ order, onDataChange }: InsuranceDetailsProps) {
    const { toast } = useToast();
    const [isSaving, startSavingTransition] = useState(false);
    const [isUploading, startUploadTransition] = useTransition();
    const [isLetterOpen, setIsLetterOpen] = useState(false);
    const formRef = useRef<HTMLFormElement>(null);


    const form = useForm<InsuranceFormValues>({
        resolver: zodResolver(insuranceSchema),
        defaultValues: {
            insuranceProvider: order.data.insuranceProvider || '',
            insurancePolicyNumber: order.data.insurancePolicyNumber || '',
            insuranceAmount: order.data.insuranceAmount || undefined,
            insuranceCurrency: order.data.insuranceCurrency || order.data.currency,
            insuranceRemarks: order.data.insuranceRemarks || '',
        },
    });

    const onSubmit = (values: InsuranceFormValues) => {
        startSavingTransition(true);
        updateOrderDataAction(order.id, values).then(result => {
            if (result.success) {
                toast({ title: "Success", description: "Insurance details have been updated." });
                onDataChange(values);
            } else {
                toast({ variant: "destructive", title: "Error", description: result.message });
            }
        }).finally(() => startSavingTransition(false));
    };
    
    const handleUploadSubmit = (event: React.FormEvent<HTMLFormElement>) => {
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
                // We would call onDataChange here if it could refetch everything, but for now revalidation handles it
            } else {
                toast({ variant: "destructive", title: "Upload Failed", description: result.message || "An unexpected error occurred." });
            }
        });
    }

    const handleLetterSuccess = (letter: PaymentLetterWithDetails) => {
        toast({
            title: "Payment Letter Created",
            description: `Letter #${letter.letterNumber} for insurance costs created successfully.`
        })
    }


    return (
        <>
        <Card>
            <CardHeader>
                <CardTitle>Insurance Details</CardTitle>
                <CardDescription>Enter insurance policy information and upload the final certificate.</CardDescription>
            </CardHeader>
            <CardContent>
                <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div className="space-y-2">
                            <Label htmlFor="insuranceProvider">Insurance Provider</Label>
                            <Input id="insuranceProvider" {...form.register('insuranceProvider')} />
                        </div>
                        <div className="space-y-2">
                            <Label htmlFor="insurancePolicyNumber">Policy Number</Label>
                            <Input id="insurancePolicyNumber" {...form.register('insurancePolicyNumber')} />
                        </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div className="space-y-2">
                            <Label>Insured Amount</Label>
                            <div className="flex gap-2">
                                <Input id="insuranceAmount" type="number" step="0.01" {...form.register('insuranceAmount')} placeholder="e.g. 100000.00" />
                                <Controller
                                    control={form.control}
                                    name="insuranceCurrency"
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

                     <div className="space-y-2 pt-4 border-t">
                        <Label htmlFor="insuranceRemarks">Remarks</Label>
                        <Textarea id="insuranceRemarks" {...form.register('insuranceRemarks')} placeholder="Add any notes related to insurance..." />
                    </div>

                    <div className="flex justify-end gap-4">
                        <Button type="button" variant="outline" onClick={() => setIsLetterOpen(true)}>
                            <Send className="mr-2 h-4 w-4" /> Request Payment
                        </Button>
                        <Button type="submit" disabled={isSaving}>
                            {isSaving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                            <Save className="mr-2 h-4 w-4" /> Save Insurance Details
                        </Button>
                    </div>
                </form>

                <div className="mt-8 pt-6 border-t">
                    <Label>Upload Insurance Certificate</Label>
                    <p className="text-sm text-muted-foreground">Upload the final, signed insurance certificate here.</p>
                     <form ref={formRef} onSubmit={handleUploadSubmit} className="space-y-4 mt-2">
                        <input type="hidden" name="orderId" value={order.id} />
                        <input type="hidden" name="docType" value="Insurance Certificate" />
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                            <div className="sm:col-span-2">
                                <Label htmlFor="file-insurance" className="sr-only">File</Label>
                                <Input id="file-insurance" name="file" type="file" required />
                            </div>
                            <div>
                                <UploadSubmitButton isPending={isUploading} />
                            </div>
                        </div>
                    </form>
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
                    name: form.getValues('insuranceProvider') || '',
                    amount: form.getValues('insuranceAmount') || 0,
                    currency: form.getValues('insuranceCurrency') as 'USD' | 'EUR' | 'EGP' || 'USD',
                    purpose: 'Insurance',
                    dueDate: new Date(),
                    paymentMethod: 'Bank Transfer'
                }]
            }}
        />
        </>
    );
}
