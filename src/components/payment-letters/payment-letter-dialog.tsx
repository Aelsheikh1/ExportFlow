
'use client';
import { useState, useEffect } from 'react';
import { useForm, useFieldArray } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { format } from 'date-fns';

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { useToast } from '@/hooks/use-toast';
import { savePaymentLetterAction, getPaymentLetterById } from '@/app/actions';
import type { PaymentLetterWithDetails, PaymentLetter, PaymentBeneficiary, CompanyKey } from '@/lib/types';
import { Loader2, PlusCircle, Trash2, Calendar as CalendarIcon, FileText, User, Building, Landmark, List, Printer } from 'lucide-react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../ui/select';
import { Calendar } from '../ui/calendar';
import { Popover, PopoverTrigger, PopoverContent } from '../ui/popover';
import { cn } from '@/lib/utils';
import { Textarea } from '../ui/textarea';
import { Card } from '@/components/ui/card';
import { Separator } from '../ui/separator';
import type { User as AuthUser } from 'lucia';
import { MakkaLogo } from '../icons/MakkaLogo';
import { MigLogo } from '../icons/MigLogo';
import { FibcoLogo } from '../icons/FibcoLogo';
import { validateRequest } from '@/lib/auth/validate';
import { PrintPaymentLetterDialog } from './print-payment-letter-dialog';

const paymentMethods = ["Bank Transfer", "Deposit", "Cash", "Cheque"] as const;
const paymentPurposes = ["Shipping", "Clearance", "Insurance", "General"] as const;

const beneficiarySchema = z.object({
  id: z.number().optional(),
  name: z.string().min(2, 'Beneficiary name is required.'),
  amount: z.coerce.number().positive('Amount must be positive.'),
  currency: z.enum(['USD', 'EUR', 'EGP']),
  purpose: z.enum(paymentPurposes),
  dueDate: z.date({ required_error: 'Due date is required.' }),
  paymentMethod: z.enum(paymentMethods),
});

const paymentLetterSchema = z.object({
  id: z.number().optional(),
  letterNumber: z.string().min(1, 'Letter number is required.'),
  orderId: z.string().optional(),
  company: z.enum(['Makka', 'MIG', 'Fibcoglobal']),
  letterDate: z.date({ required_error: 'Letter date is required.' }),
  requester: z.string().min(1, 'Requester is required.'),
  remarks: z.string().optional(),
  beneficiaries: z.array(beneficiarySchema).min(1, 'At least one beneficiary is required.'),
});

type PaymentLetterFormValues = z.infer<typeof paymentLetterSchema>;

interface PaymentLetterDialogProps {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  onSuccess: (letter: PaymentLetterWithDetails) => void;
  letter?: PaymentLetterWithDetails;
  user?: AuthUser | null;
  defaultValues?: Partial<PaymentLetterFormValues>;
}

export function PaymentLetterDialog({ isOpen, onOpenChange, onSuccess, letter, user: propUser, defaultValues }: PaymentLetterDialogProps) {
  const { toast } = useToast();
  const [isSaving, setIsSaving] = useState(false);
  const isEditMode = !!letter;
  const [letterToPrint, setLetterToPrint] = useState<PaymentLetterWithDetails | null>(null);
  const [isPrintDialogOpen, setIsPrintDialogOpen] = useState(false);
  const [currentUser, setCurrentUser] = useState<AuthUser | null>(propUser || null);

  const form = useForm<PaymentLetterFormValues>({
    resolver: zodResolver(paymentLetterSchema),
  });

  useEffect(() => {
    async function fetchUserAndSetDefaults() {
        let finalUser = currentUser;
        if (!finalUser) {
            const { user } = await validateRequest();
            setCurrentUser(user);
            finalUser = user;
        }

        if (isOpen) {
            if (isEditMode && letter) {
                form.reset({
                    ...letter,
                    letterDate: new Date(letter.letterDate),
                    beneficiaries: letter.beneficiaries.map(b => ({...b, dueDate: new Date(b.dueDate)}))
                });
            } else {
                form.reset({
                    letterNumber: '',
                    company: 'Makka',
                    letterDate: new Date(),
                    requester: finalUser?.displayName || '',
                    remarks: '',
                    beneficiaries: [{ name: '', amount: 0, currency: 'USD', purpose: 'General', dueDate: new Date(), paymentMethod: 'Bank Transfer' }],
                    ...defaultValues,
                    requester: finalUser?.displayName || defaultValues?.requester || '',
                });
            }
        }
    }
    fetchUserAndSetDefaults();
  }, [isOpen, letter, isEditMode, form, defaultValues, currentUser]);

  const { fields, append, remove } = useFieldArray({
    control: form.control,
    name: 'beneficiaries',
  });
  
  const handlePrint = async (letterData: PaymentLetterWithDetails) => {
    const letterForPrinting = await getPaymentLetterById(letterData.id);
    if(letterForPrinting) {
      setLetterToPrint(letterForPrinting);
      setIsPrintDialogOpen(true);
    } else {
      toast({ variant: 'destructive', title: 'Error', description: 'Could not fetch letter for printing.' });
    }
  };

  const onSubmit = async (values: PaymentLetterFormValues, andPrint: boolean = false) => {
    setIsSaving(true);
    const letterToSave: Omit<PaymentLetter, 'id' | 'beneficiaries'> & { id?: number, beneficiaries: (Omit<PaymentBeneficiary, 'id'> & {id?: number})[]} = {
        ...values,
        orderId: values.orderId || null,
        remarks: values.remarks || null,
        letterDate: format(values.letterDate, 'yyyy-MM-dd'),
        beneficiaries: values.beneficiaries.map(b => ({
            ...b,
            dueDate: format(b.dueDate, 'yyyy-MM-dd')
        }))
    }
    
    try {
      const result = await savePaymentLetterAction(letterToSave);
      if (result.success && result.letter) {
        toast({
          title: `Payment Letter ${isEditMode ? 'Updated' : 'Created'}`,
          description: `Letter #${result.letter.letterNumber} has been saved.`,
        });
        onSuccess(result.letter);
        onOpenChange(false);
        if (andPrint) {
            handlePrint(result.letter);
        }
      } else {
        throw new Error(result.message);
      }
    } catch (error) {
      toast({
        variant: 'destructive',
        title: 'Save Failed',
        description: error instanceof Error ? error.message : 'An unexpected error occurred.',
      });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <>
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-5xl flex flex-col max-h-[90vh] p-0">
        <DialogHeader className="p-6 pb-4 bg-muted/50 rounded-t-lg shrink-0">
          <DialogTitle className="flex items-center gap-2 text-xl"><FileText className="text-primary"/>{isEditMode ? 'Edit' : 'Create'} Payment Letter</DialogTitle>
          <DialogDescription>
            Fill in the details for the payment request letter. Click save when you're done.
          </DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form className="flex flex-col flex-1 overflow-y-hidden">
            <div className="flex-1 overflow-y-auto px-6">
                <div className="space-y-6 py-4">
                    <Card className="p-6 bg-muted/50 border-none shadow-none">
                        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                            <FormField control={form.control} name="letterNumber" render={({ field }) => (
                                <FormItem><FormLabel className="flex items-center gap-2"><FileText className="h-4 w-4"/>Letter Number</FormLabel><FormControl><Input {...field} /></FormControl><FormMessage /></FormItem>
                            )} />
                            <FormField control={form.control} name="letterDate" render={({ field }) => (
                                <FormItem className="flex flex-col"><FormLabel className="flex items-center gap-2"><CalendarIcon className="h-4 w-4"/>Letter Date</FormLabel><Popover><PopoverTrigger asChild>
                                    <FormControl><Button variant={"outline"} className={cn("pl-3 text-left font-normal bg-card", !field.value && "text-muted-foreground")}>
                                        {field.value ? format(field.value, "PPP") : <span>Pick a date</span>}<CalendarIcon className="ml-auto h-4 w-4 opacity-50" />
                                    </Button></FormControl>
                                </PopoverTrigger><PopoverContent className="w-auto p-0" align="start"><Calendar mode="single" selected={field.value} onSelect={field.onChange} /></PopoverContent></Popover><FormMessage /></FormItem>
                            )} />
                            <FormField control={form.control} name="company" render={({ field }) => (
                                <FormItem><FormLabel className="flex items-center gap-2"><Building className="h-4 w-4"/>Company</FormLabel><Select onValueChange={field.onChange} value={field.value}><FormControl><SelectTrigger className="bg-card"><SelectValue/></SelectTrigger></FormControl><SelectContent>
                                    <SelectItem value="Makka"><div className="flex items-center gap-2"><MakkaLogo className="h-3"/> Makka</div></SelectItem>
                                    <SelectItem value="MIG"><div className="flex items-center gap-2"><MigLogo className="h-3"/> MIG</div></SelectItem>
                                    <SelectItem value="Fibcoglobal"><div className="flex items-center gap-2"><FibcoLogo className="h-3"/> Fibco Global</div></SelectItem>
                                </SelectContent></Select><FormMessage /></FormItem>
                            )} />
                            <FormField control={form.control} name="requester" render={({ field }) => (
                                <FormItem><FormLabel className="flex items-center gap-2"><User className="h-4 w-4"/>Requester</FormLabel><FormControl><Input {...field} disabled /></FormControl><FormMessage /></FormItem>
                            )} />
                        </div>
                    </Card>
                    
                    <div>
                        <h3 className="text-lg font-semibold mb-2 flex items-center gap-2"><Landmark className="h-5 w-5"/> Beneficiaries</h3>
                        <Separator className="mb-4" />
                        <div className="space-y-4">
                        {fields.map((field, index) => (
                            <div key={field.id} className="grid grid-cols-1 md:grid-cols-12 gap-x-4 gap-y-2 p-4 border rounded-lg relative bg-background">
                                <FormField control={form.control} name={`beneficiaries.${index}.name`} render={({ field }) => (
                                    <FormItem className="col-span-12 md:col-span-3"><FormLabel>Beneficiary Name</FormLabel><FormControl><Input {...field} /></FormControl><FormMessage /></FormItem>
                                )}/>
                                <FormField control={form.control} name={`beneficiaries.${index}.amount`} render={({ field }) => (
                                    <FormItem className="col-span-6 md:col-span-2"><FormLabel>Amount</FormLabel><FormControl><Input type="number" {...field} /></FormControl><FormMessage /></FormItem>
                                )}/>
                                <FormField control={form.control} name={`beneficiaries.${index}.currency`} render={({ field }) => (
                                    <FormItem className="col-span-6 md:col-span-1"><FormLabel>CCY</FormLabel><Select onValueChange={field.onChange} value={field.value}><FormControl><SelectTrigger><SelectValue/></SelectTrigger></FormControl><SelectContent>
                                        <SelectItem value="USD">USD</SelectItem><SelectItem value="EUR">EUR</SelectItem><SelectItem value="EGP">EGP</SelectItem>
                                    </SelectContent></Select><FormMessage /></FormItem>
                                )}/>
                                <FormField control={form.control} name={`beneficiaries.${index}.purpose`} render={({ field }) => (
                                    <FormItem className="col-span-12 md:col-span-2"><FormLabel>Purpose</FormLabel>
                                    <Select onValueChange={field.onChange} value={field.value}><FormControl><SelectTrigger><SelectValue /></SelectTrigger></FormControl><SelectContent>
                                      {paymentPurposes.map(purpose => <SelectItem key={purpose} value={purpose}>{purpose}</SelectItem>)}
                                    </SelectContent></Select>
                                    <FormMessage /></FormItem>
                                )}/>
                                 <FormField control={form.control} name={`beneficiaries.${index}.dueDate`} render={({ field }) => (
                                    <FormItem className="col-span-6 md:col-span-2 flex flex-col"><FormLabel>Due Date</FormLabel><Popover><PopoverTrigger asChild>
                                        <FormControl><Button variant={"outline"} className={cn("pl-3 text-left font-normal", !field.value && "text-muted-foreground")}>
                                            {field.value ? format(field.value, "PPP") : <span>Pick a date</span>}<CalendarIcon className="ml-auto h-4 w-4 opacity-50" />
                                        </Button></FormControl>
                                    </PopoverTrigger><PopoverContent className="w-auto p-0"><Calendar mode="single" selected={field.value} onSelect={field.onChange} /></PopoverContent></Popover><FormMessage /></FormItem>
                                )}/>
                                <FormField control={form.control} name={`beneficiaries.${index}.paymentMethod`} render={({ field }) => (
                                    <FormItem className="col-span-6 md:col-span-2"><FormLabel>Method</FormLabel>
                                    <Select onValueChange={field.onChange} value={field.value}><FormControl><SelectTrigger><SelectValue /></SelectTrigger></FormControl><SelectContent>
                                      {paymentMethods.map(method => <SelectItem key={method} value={method}>{method}</SelectItem>)}
                                    </SelectContent></Select>
                                    <FormMessage /></FormItem>
                                )}/>
                                {fields.length > 1 && (
                                <Button type="button" variant="ghost" size="icon" className="absolute top-1 right-1" onClick={() => remove(index)}>
                                    <Trash2 className="h-4 w-4 text-destructive"/>
                                </Button>
                                )}
                            </div>
                        ))}
                        <Button type="button" variant="outline" size="sm" onClick={() => append({ name: '', amount: 0, currency: 'USD', purpose: 'General', dueDate: new Date(), paymentMethod: 'Bank Transfer' })}>
                            <PlusCircle className="mr-2 h-4 w-4" /> Add Beneficiary
                        </Button>
                        </div>
                    </div>
                     <FormField control={form.control} name="remarks" render={({ field }) => (
                        <FormItem><FormLabel className="flex items-center gap-2"><List className="h-4 w-4"/>Remarks</FormLabel><FormControl><Textarea {...field} /></FormControl><FormMessage /></FormItem>
                    )} />
                </div>
            </div>
            <DialogFooter className="p-6 bg-muted/50 border-t rounded-b-lg shrink-0">
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
              <Button type="button" onClick={form.handleSubmit((data) => onSubmit(data, false))} disabled={isSaving}>
                {isSaving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Save
              </Button>
               <Button type="button" onClick={form.handleSubmit((data) => onSubmit(data, true))} disabled={isSaving}>
                {isSaving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                <Printer className="mr-2 h-4 w-4"/>
                Save & Print
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
    {letterToPrint && (
      <PrintPaymentLetterDialog 
        isOpen={isPrintDialogOpen}
        onOpenChange={setIsPrintDialogOpen}
        letter={letterToPrint}
      />
    )}
    </>
  );
}
