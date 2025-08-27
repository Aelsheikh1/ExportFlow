
'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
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
import { addLeadAction, updateLeadAction, addQuotationAction } from '@/app/actions';
import type { LeadWithQuotations } from '@/lib/types';
import { Loader2, Lightbulb, MessageCircleQuestion } from 'lucide-react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './ui/select';
import { ScrollArea } from './ui/scroll-area';
import { countries } from '@/lib/countries';

const leadSchema = z.object({
  name: z.string().min(2, 'Name must be at least 2 characters.'),
  contactPerson: z.string().min(2, 'Contact person is required.'),
  email: z.string().email('Invalid email address.'),
  country: z.string().min(2, 'Country is required.'),
  source: z.string().optional(),
  identificationType: z.enum(['VAT', 'Registration No.'], { required_error: 'ID type is required.' }),
  identificationValue: z.string().min(1, 'ID value is required.'),
});

type LeadFormValues = z.infer<typeof leadSchema>;

interface LeadDialogProps {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  onSuccess: (lead: LeadWithQuotations) => void;
  lead?: LeadWithQuotations;
}

export function LeadDialog({ isOpen, onOpenChange, onSuccess, lead }: LeadDialogProps) {
  const { toast } = useToast();
  const router = useRouter();
  const [isSaving, setIsSaving] = useState(false);
  const isEditMode = !!lead;

  const form = useForm<LeadFormValues>({
    resolver: zodResolver(leadSchema),
    defaultValues: { name: '', contactPerson: '', email: '', country: '', source: '', identificationType: 'VAT', identificationValue: '' },
  });

  useEffect(() => {
    if (isOpen) {
      if (isEditMode && lead) {
        form.reset({
          name: lead.name,
          contactPerson: lead.contactPerson,
          email: lead.email,
          country: lead.country,
          source: lead.source || '',
          identificationType: lead.identificationType as 'VAT' | 'Registration No.' | undefined,
          identificationValue: lead.identificationValue || '',
        });
      } else {
        form.reset({ name: '', contactPerson: '', email: '', country: '', source: '', identificationType: 'VAT', identificationValue: '' });
      }
    }
  }, [isOpen, lead, isEditMode, form]);

  const handleSubmit = async (values: LeadFormValues, andCreateQuotation = false) => {
    setIsSaving(true);
    try {
      const result = isEditMode
        ? await updateLeadAction(lead!.id, values)
        : await addLeadAction(values);

      if (result.success && result.lead) {
        toast({
          title: `Lead ${isEditMode ? 'Updated' : 'Created'}`,
          description: `${result.lead.name} has been saved.`,
        });
        
        onSuccess({ ...result.lead, quotations: lead?.quotations || [] });
        onOpenChange(false);
        
        if (andCreateQuotation && !isEditMode) {
          router.push(`/quotations/new?leadId=${result.lead.id}`);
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
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg p-0 flex flex-col max-h-[90vh]">
        <DialogHeader className="p-6 pb-4 bg-muted/50 rounded-t-lg shrink-0">
          <DialogTitle className="flex items-center gap-2"><Lightbulb className="h-5 w-5 text-primary"/>{isEditMode ? 'Edit' : 'New'} Lead</DialogTitle>
          <DialogDescription>
            Enter the details for the potential client.
          </DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form className="flex-1 overflow-y-hidden flex flex-col">
            <div className="flex-1 overflow-y-auto px-6">
                <div className="space-y-4 py-4">
                    <FormField control={form.control} name="name" render={({ field }) => (
                        <FormItem><FormLabel>Lead Name</FormLabel><FormControl><Input {...field} placeholder="e.g. Acme International" /></FormControl><FormMessage /></FormItem>
                    )} />
                    <FormField control={form.control} name="contactPerson" render={({ field }) => (
                        <FormItem><FormLabel>Contact Person</FormLabel><FormControl><Input {...field} placeholder="e.g. Jane Doe" /></FormControl><FormMessage /></FormItem>
                    )} />
                    <FormField control={form.control} name="email" render={({ field }) => (
                        <FormItem><FormLabel>Email</FormLabel><FormControl><Input {...field} type="email" placeholder="e.g. jane.doe@acme.com" /></FormControl><FormMessage /></FormItem>
                    )} />
                    <FormField control={form.control} name="country" render={({ field }) => (
                        <FormItem>
                            <FormLabel>Country</FormLabel>
                            <Select onValueChange={field.onChange} value={field.value}>
                                <FormControl><SelectTrigger><SelectValue placeholder="Select a country" /></SelectTrigger></FormControl>
                                <SelectContent><ScrollArea className="h-72">{countries.map((country) => (
                                    <SelectItem key={country.code} value={country.name}>{country.name}</SelectItem>
                                ))}</ScrollArea></SelectContent>
                            </Select>
                            <FormMessage />
                        </FormItem>
                    )} />
                    <div className="grid grid-cols-2 gap-4">
                      <FormField control={form.control} name="identificationType" render={({ field }) => (
                          <FormItem><FormLabel>ID Type</FormLabel>
                          <Select onValueChange={field.onChange} value={field.value}><FormControl><SelectTrigger><SelectValue /></SelectTrigger></FormControl><SelectContent>
                              <SelectItem value="VAT">VAT</SelectItem>
                              <SelectItem value="Registration No.">Registration No.</SelectItem>
                          </SelectContent></Select>
                          <FormMessage /></FormItem>
                      )} />
                      <FormField control={form.control} name="identificationValue" render={({ field }) => (
                          <FormItem><FormLabel>ID Value</FormLabel><FormControl><Input {...field} placeholder="Enter ID number" /></FormControl><FormMessage /></FormItem>
                      )} />
                    </div>
                    <FormField control={form.control} name="source" render={({ field }) => (
                        <FormItem><FormLabel>Lead Source (Optional)</FormLabel><FormControl><Input {...field} placeholder="e.g. Website, Referral, Trade Show" /></FormControl><FormMessage /></FormItem>
                    )} />
                </div>
            </div>
            <DialogFooter className="p-6 bg-muted/50 border-t rounded-b-lg shrink-0">
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
              {isEditMode ? (
                <Button onClick={form.handleSubmit((data) => handleSubmit(data, false))} disabled={isSaving}>
                  {isSaving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  Save Changes
                </Button>
              ) : (
                <>
                  <Button type="button" variant="secondary" onClick={form.handleSubmit((data) => handleSubmit(data, false))} disabled={isSaving}>
                    {isSaving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                    Save and Close
                  </Button>
                  <Button type="button" onClick={form.handleSubmit((data) => handleSubmit(data, true))} disabled={isSaving}>
                    {isSaving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                    <MessageCircleQuestion className="mr-2 h-4 w-4"/>
                    Save & Create Quotation
                  </Button>
                </>
              )}
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
