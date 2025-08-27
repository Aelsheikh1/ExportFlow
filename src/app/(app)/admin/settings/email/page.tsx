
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
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { Loader2, Mail, Info } from "lucide-react"
import { useToast } from "@/hooks/use-toast"
import { getCompanySettingsAction, updateCompanySettingsAction } from "@/app/actions"
import type { CompanySettings } from "@/lib/types"
import { Skeleton } from "@/components/ui/skeleton"
import { Alert, AlertTitle, AlertDescription } from "@/components/ui/alert"

function SubmitButton({ isPending, children }: { isPending: boolean, children: React.ReactNode }) {
    return (
        <Button type="submit" disabled={isPending}>
            {isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            {children}
        </Button>
    )
}

export default function EmailSettingsPage() {
  const { toast } = useToast()
  const [settings, setSettings] = useState<CompanySettings | null>(null)
  const [isPending, startTransition] = useTransition();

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

  const handleEmailSettingsSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    startTransition(async () => {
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
        <Alert>
            <Info className="h-4 w-4"/>
            <AlertTitle>Important: SMTP Configuration Required</AlertTitle>
            <AlertDescription>
                To enable email sending, you must configure your Google Workspace SMTP credentials in the `.env.local` file at the root of the project. You will need to create an "App Password" for your Google account.
            </AlertDescription>
        </Alert>
        <Card>
            <CardHeader>
                <CardTitle className="flex items-center gap-2"><Mail className="h-5 w-5"/> Email Configuration</CardTitle>
                <CardDescription>Manage the email addresses used for sending notifications from the application.</CardDescription>
            </CardHeader>
            <CardContent>
                <form onSubmit={handleEmailSettingsSubmit} className="space-y-6">
                    <div className="space-y-2">
                        <Label htmlFor="fromEmail">"From" Email Address</Label>
                        <Input id="fromEmail" name="fromEmail" type="email" defaultValue={settings.fromEmail} placeholder="e.g. sales@yourcompany.com" />
                        <p className="text-sm text-muted-foreground">The address that appears as the sender for client-facing emails (quotations, PIs, etc.).</p>
                    </div>
                     <div className="space-y-2">
                        <Label htmlFor="legalAffairsEmail">Legal Affairs Department Email</Label>
                        <Input id="legalAffairsEmail" name="legalAffairsEmail" type="email" defaultValue={settings.legalAffairsEmail} placeholder="e.g. legal@yourcompany.com" />
                         <p className="text-sm text-muted-foreground">The address where "Submit to Legal" document samples will be sent.</p>
                    </div>
                    <SubmitButton isPending={isPending}>Save Email Settings</SubmitButton>
                </form>
            </CardContent>
        </Card>
    </div>
  )
}
