
'use client'

import { useState, useEffect, useTransition } from "react"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Button } from "@/components/ui/button"
import { Loader2, ListPlus } from "lucide-react"
import { useToast } from "@/hooks/use-toast"
import { getCompanySettingsAction, updateCompanySettingsAction } from "@/app/actions"
import type { CompanySettings } from "@/lib/types"
import { Skeleton } from "@/components/ui/skeleton"

function SubmitButton({ isPending, children }: { isPending: boolean, children: React.ReactNode }) {
    return (
        <Button type="submit" disabled={isPending}>
            {isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            {children}
        </Button>
    )
}

export default function DropdownSettingsPage() {
  const { toast } = useToast()
  const [settings, setSettings] = useState<CompanySettings | null>(null)
  
  const [isDropdownsPending, startDropdownsTransition] = useTransition();

  const fetchSettings = () => {
    getCompanySettingsAction().then(res => {
        if ('error' in res) {
            toast({ variant: 'destructive', title: 'Error', description: res.error });
            setSettings(null);
        } else {
            setSettings(res);
        }
    });
  };

  useEffect(() => {
    fetchSettings();
  }, []);

  const handleDropdownsSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    startDropdownsTransition(async () => {
        const result = await updateCompanySettingsAction(formData);
        if (result.success) {
          toast({ title: 'Success', description: result.message });
          fetchSettings();
        } else {
          toast({ variant: 'destructive', title: 'Error', description: result.message });
        }
    });
  };
  
  if (!settings) {
    return (
        <div className="space-y-6">
            <Skeleton className="h-96 w-full" />
        </div>
    )
  }

  return (
    <div className="space-y-6">
        <Card>
            <CardHeader>
                <CardTitle className="flex items-center gap-2"><ListPlus className="h-5 w-5"/> Application Dropdown Options</CardTitle>
                <CardDescription>Manage the options available in various dropdowns across the application. Each option should be on a new line.</CardDescription>
            </CardHeader>
            <CardContent>
                <form onSubmit={handleDropdownsSubmit} className="space-y-4">
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                        <div className="space-y-2">
                            <Label htmlFor="deliveryMethods">Delivery Methods</Label>
                            <Textarea id="deliveryMethods" name="deliveryMethods" defaultValue={(settings.deliveryMethods || []).join('\n')} className="min-h-[120px]" />
                        </div>
                        <div className="space-y-2">
                            <Label htmlFor="deliveryTerms">Delivery Terms</Label>
                            <Textarea id="deliveryTerms" name="deliveryTerms" defaultValue={(settings.deliveryTerms || []).join('\n')} className="min-h-[120px]" />
                        </div>
                        <div className="space-y-2">
                            <Label htmlFor="paymentTerms">Payment Terms</Label>
                            <Textarea id="paymentTerms" name="paymentTerms" defaultValue={(settings.paymentTerms || []).join('\n')} className="min-h-[120px]" />
                        </div>
                        <div className="space-y-2">
                            <Label htmlFor="currencies">Currencies</Label>
                            <Textarea id="currencies" name="currencies" defaultValue={(settings.currencies || []).join('\n')} className="min-h-[120px]" />
                        </div>
                         <div className="space-y-2">
                            <Label htmlFor="uomOptions">Units of Measurement (UOM)</Label>
                            <Textarea id="uomOptions" name="uomOptions" defaultValue={(settings.uomOptions || []).join('\n')} className="min-h-[120px]" />
                        </div>
                        <div className="space-y-2">
                            <Label htmlFor="expenseTypes">Expense Types</Label>
                            <Textarea id="expenseTypes" name="expenseTypes" defaultValue={(settings.expenseTypes || []).join('\n')} className="min-h-[120px]" />
                        </div>
                    </div>
                    <SubmitButton isPending={isDropdownsPending}>Save Dropdown Options</SubmitButton>
                </form>
            </CardContent>
        </Card>
    </div>
  )
}

    