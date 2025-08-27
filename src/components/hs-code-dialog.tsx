
"use client";

import { useState, useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Loader2, ReceiptText } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import { addHsCodeAction, updateHsCodeAction } from "@/app/actions";
import type { HsCode } from "@/lib/types";

const hsCodeSchema = z.object({
  code: z.string().min(1, "HS Code is required."),
  arabicDescription: z.string().min(2, "Arabic description is required."),
  englishDescription: z.string().optional(),
});

type HsCodeFormValues = z.infer<typeof hsCodeSchema>;

interface HsCodeDialogProps {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  onSuccess: (hsCode: HsCode) => void;
  hsCode?: HsCode;
}

export function HsCodeDialog({ isOpen, onOpenChange, onSuccess, hsCode }: HsCodeDialogProps) {
  const { toast } = useToast();
  const [isSaving, setIsSaving] = useState(false);
  const isEditMode = hsCode !== undefined;

  const form = useForm<HsCodeFormValues>({
    resolver: zodResolver(hsCodeSchema),
    defaultValues: {
      code: "",
      englishDescription: "",
      arabicDescription: "",
    },
  });

  useEffect(() => {
    if (isOpen) {
      form.reset(isEditMode ? hsCode : { code: "", englishDescription: "", arabicDescription: "" });
    }
  }, [isOpen, hsCode, isEditMode, form]);

  const handleSubmit = async (values: HsCodeFormValues) => {
    setIsSaving(true);
    try {
      const dataToSave = {
        ...values,
        englishDescription: values.englishDescription || '', // Ensure it's not undefined
      };
      
      const result = isEditMode
        ? await updateHsCodeAction(hsCode!.id, dataToSave)
        : await addHsCodeAction(dataToSave);

      if (result.success && result.hsCode) {
        toast({
          title: isEditMode ? "HS Code Updated" : "HS Code Added",
          description: `Code ${result.hsCode.code} has been successfully saved.`,
        });
        onSuccess(result.hsCode);
        onOpenChange(false);
      } else {
        throw new Error(result.message);
      }
    } catch (error) {
      toast({
        variant: "destructive",
        title: `Failed to ${isEditMode ? 'Update' : 'Add'} HS Code`,
        description: error instanceof Error ? error.message : "An unexpected error occurred. Please try again.",
      });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md p-0 flex flex-col max-h-[90vh]">
        <DialogHeader className="p-6 pb-4 bg-muted/50 rounded-t-lg shrink-0">
          <DialogTitle className="flex items-center gap-2 text-xl"><ReceiptText className="text-primary"/>{isEditMode ? "Edit HS Code" : "Add New HS Code"}</DialogTitle>
          <DialogDescription>
            Enter the code and its English and Arabic descriptions.
          </DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(handleSubmit)} className="flex-1 overflow-y-hidden flex flex-col">
            <div className="flex-1 overflow-y-auto px-6">
              <div className="space-y-4 py-4">
                <FormField
                  control={form.control}
                  name="code"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>HS Code</FormLabel>
                      <FormControl><Input placeholder="e.g. 8517.12" {...field} /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="arabicDescription"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Arabic Description</FormLabel>
                      <FormControl><Input dir="rtl" className="font-arabic" placeholder="e.g. هواتف للشبكات الخلوية" {...field} /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="englishDescription"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>English Description (Optional)</FormLabel>
                      <FormControl><Input placeholder="e.g. Telephones for cellular networks" {...field} /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
            </div>
            <DialogFooter className="p-6 bg-muted/50 border-t rounded-b-lg shrink-0">
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={isSaving}>Cancel</Button>
              <Button type="submit" disabled={isSaving}>
                {isSaving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                {isEditMode ? "Save Changes" : "Add HS Code"}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
