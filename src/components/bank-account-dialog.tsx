
"use client";

import { useState, useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Loader2, Landmark } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import { addBankAccountAction, updateBankAccountAction } from "@/app/actions";
import type { BankDetails } from "@/lib/types";

const bankAccountSchema = z.object({
  bankName: z.string().min(2, "Bank name must be at least 2 characters."),
  currency: z.string().length(3, "Currency must be a 3-letter code (e.g., USD).").transform(v => v.toUpperCase()),
  accountName: z.string().min(2, "Account name is required."),
  accountNumber: z.string().min(1, "Account number is required."),
  swiftBic: z.string().optional(),
  iban: z.string().optional(),
});

type BankAccountFormValues = z.infer<typeof bankAccountSchema>;

interface BankAccountDialogProps {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  onSuccess: () => void;
  bankAccount?: BankDetails;
}

export function BankAccountDialog({ isOpen, onOpenChange, onSuccess, bankAccount }: BankAccountDialogProps) {
  const { toast } = useToast();
  const [isSaving, setIsSaving] = useState(false);
  const isEditMode = bankAccount !== undefined;

  const form = useForm<BankAccountFormValues>({
    resolver: zodResolver(bankAccountSchema),
    defaultValues: {
      bankName: "",
      currency: "",
      accountName: "",
      accountNumber: "",
      swiftBic: "",
      iban: "",
    },
  });

  useEffect(() => {
    if (isOpen) {
        form.reset(isEditMode ? bankAccount : {
            bankName: "",
            currency: "",
            accountName: "",
            accountNumber: "",
            swiftBic: "",
            iban: "",
        });
    }
  }, [isOpen, bankAccount, isEditMode, form]);

  const onSubmit = async (values: BankAccountFormValues) => {
    setIsSaving(true);
    try {
      const result = isEditMode
        ? await updateBankAccountAction({ ...values, id: bankAccount!.id })
        : await addBankAccountAction(values);

      if (result.success) {
        toast({
          title: isEditMode ? "Bank Account Updated" : "Bank Account Added",
          description: `${result.bankAccount?.bankName} has been successfully ${isEditMode ? 'updated' : 'added'}.`,
        });
        onSuccess();
        onOpenChange(false);
      } else {
        throw new Error(result.message);
      }
    } catch (error) {
      toast({
        variant: "destructive",
        title: `Failed to ${isEditMode ? 'Update' : 'Add'} Bank Account`,
        description: error instanceof Error ? error.message : "An unexpected error occurred.",
      });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md p-0 flex flex-col max-h-[90vh]">
        <DialogHeader className="p-6 pb-4 bg-muted/50 rounded-t-lg shrink-0">
          <DialogTitle className="flex items-center gap-2 text-xl"><Landmark className="text-primary"/>{isEditMode ? "Edit Bank Account" : "Add New Bank Account"}</DialogTitle>
          <DialogDescription>
            {isEditMode ? "Update the account details." : "Enter the details for the new bank account."}
          </DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="flex-1 overflow-y-hidden flex flex-col">
            <div className="flex-1 overflow-y-auto px-6">
                <div className="space-y-4 py-2">
                    <FormField control={form.control} name="bankName" render={({ field }) => (
                        <FormItem><FormLabel>Bank Name</FormLabel><FormControl><Input placeholder="e.g. Global Export Bank" {...field} /></FormControl><FormMessage /></FormItem>
                    )} />
                    <FormField control={form.control} name="currency" render={({ field }) => (
                        <FormItem><FormLabel>Currency</FormLabel><FormControl><Input placeholder="e.g. USD" {...field} /></FormControl><FormMessage /></FormItem>
                    )} />
                    <FormField control={form.control} name="accountName" render={({ field }) => (
                        <FormItem><FormLabel>Account Name</FormLabel><FormControl><Input placeholder="e.g. ExportFlow Corp" {...field} /></FormControl><FormMessage /></FormItem>
                    )} />
                    <FormField control={form.control} name="accountNumber" render={({ field }) => (
                        <FormItem><FormLabel>Account Number</FormLabel><FormControl><Input placeholder="e.g. 123-456-789" {...field} /></FormControl><FormMessage /></FormItem>
                    )} />
                    <FormField control={form.control} name="swiftBic" render={({ field }) => (
                        <FormItem><FormLabel>SWIFT/BIC</FormLabel><FormControl><Input placeholder="e.g. GEBKGBLAXXX" {...field} /></FormControl><FormMessage /></FormItem>
                    )} />
                    <FormField control={form.control} name="iban" render={({ field }) => (
                        <FormItem><FormLabel>IBAN</FormLabel><FormControl><Input placeholder="e.g. GB29 NWBK 6016 1331 9268 19" {...field} /></FormControl><FormMessage /></FormItem>
                    )} />
                </div>
            </div>
            <DialogFooter className="p-6 bg-muted/50 border-t rounded-b-lg shrink-0">
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={isSaving}>
                Cancel
              </Button>
              <Button type="submit" disabled={isSaving}>
                {isSaving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                {isEditMode ? "Save Changes" : "Add Account"}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
