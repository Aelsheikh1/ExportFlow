
'use client'

import { useState, useEffect, useTransition, useRef } from "react"
import Image from "next/image"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Label } from "@/components/ui/label"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Button } from "@/components/ui/button"
import { useTheme } from "@/components/theme-provider"
import { Upload, Loader2, Building, FileText } from "lucide-react"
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

export default function CompanySettingsPage() {
  const { toast } = useToast()
  const [settings, setSettings] = useState<CompanySettings | null>(null)
  
  const [isPending, startTransition] = useTransition();

  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    getCompanySettingsAction().then(setSettings);
  }, []);

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    startTransition(async () => {
        const result = await updateCompanySettingsAction(formData);
        if (result.success) {
          toast({ title: 'Success', description: result.message });
          getCompanySettingsAction().then(setSettings);
        } else {
          toast({ variant: 'destructive', title: 'Error', description: result.message });
        }
        const logoInput = (formRef.current?.elements.namedItem('logo') as HTMLInputElement);
        if (logoInput) {
            logoInput.value = '';
        }
    });
  };
  
  if (!settings) {
    return (
        <div className="space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
                <Skeleton className="h-48 w-full" />
                <Skeleton className="h-64 w-full" />
                <Skeleton className="h-64 w-full" />
            </div>
        </div>
    )
  }

  return (
    <div className="space-y-6">
      <form ref={formRef} onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
        <Card>
            <CardHeader>
                <CardTitle className="flex items-center gap-2"><Building className="h-5 w-5"/> Company Logo</CardTitle>
                <CardDescription>Update your company logo for branding on documents.</CardDescription>
            </CardHeader>
            <CardContent>
                <div className="space-y-4">
                    <div>
                        <Label>Company Logo</Label>
                        <div className="mt-2 flex items-center gap-4">
                            {settings.logoUrl ? (
                                <Image src={settings.logoUrl} alt="Company Logo" width={128} height={40} className="rounded-md bg-muted p-2" />
                            ) : (
                                <div className="h-16 w-32 rounded-md bg-muted flex items-center justify-center text-sm text-muted-foreground">No Logo</div>
                            )}
                            <Input id="logo" name="logo" type="file" accept="image/*" />
                        </div>
                    </div>
                </div>
            </CardContent>
        </Card>
        
        <Card className="lg:row-span-2">
            <CardHeader>
                <CardTitle className="flex items-center gap-2"><Building className="h-5 w-5"/> Company Information</CardTitle>
                <CardDescription>This information will appear on documents like quotations.</CardDescription>
            </CardHeader>
            <CardContent>
                <div className="space-y-4">
                    <div className="space-y-2">
                        <Label htmlFor="companyName">Company Name</Label>
                        <Input id="companyName" name="companyName" defaultValue={settings.companyName} placeholder="e.g. ExportFlow Inc." />
                    </div>
                     <div className="space-y-2">
                        <Label htmlFor="companyAddress">Company Address</Label>
                        <Input id="companyAddress" name="companyAddress" defaultValue={settings.companyAddress} placeholder="e.g. 123 Export Lane, Commerce City" />
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        <div className="space-y-2">
                            <Label htmlFor="companyPhone">Company Phone</Label>
                            <Input id="companyPhone" name="companyPhone" defaultValue={settings.companyPhone} placeholder="e.g. +1-555-123-4567" />
                        </div>
                        <div className="space-y-2">
                            <Label htmlFor="companyEmail">Company Email</Label>
                            <Input id="companyEmail" name="companyEmail" defaultValue={settings.companyEmail} placeholder="e.g. contact@exportflow.com" />
                        </div>
                        <div className="space-y-2">
                            <Label htmlFor="companyWebsite">Company Website</Label>
                            <Input id="companyWebsite" name="companyWebsite" defaultValue={settings.companyWebsite} placeholder="e.g. www.exportflow.com" />
                        </div>
                    </div>
                </div>
            </CardContent>
        </Card>

        <Card className="lg:col-span-2">
            <CardHeader>
                <CardTitle className="flex items-center gap-2"><FileText className="h-5 w-5"/> Document Defaults</CardTitle>
                <CardDescription>Set default header and footer content for generated documents.</CardDescription>
            </CardHeader>
            <CardContent>
                <div className="space-y-4">
                    <div>
                        <Label htmlFor="defaultHeader">Default Header</Label>
                        <Textarea id="defaultHeader" name="defaultHeader" defaultValue={settings.defaultHeader} className="mt-2 min-h-[100px]" placeholder="e.g. <html><h1>My Company</h1></html>" />
                    </div>
                    <div>
                        <Label htmlFor="defaultFooter">Default Footer</Label>
                        <Textarea id="defaultFooter" name="defaultFooter" defaultValue={settings.defaultFooter} className="mt-2 min-h-[100px]" placeholder="e.g. <html><p>Confidential</p></html>" />
                    </div>
                    <SubmitButton isPending={isPending}>Save All Company Settings</SubmitButton>
                </div>
            </CardContent>
        </Card>
      </form>
    </div>
  )
}
