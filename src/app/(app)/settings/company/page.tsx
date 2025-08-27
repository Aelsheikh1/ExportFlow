
'use client'

import { useState, useEffect, useTransition } from "react"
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
import { Upload, Loader2, Building, FileText, Landmark, PlusCircle, Pencil } from "lucide-react"
import { useToast } from "@/hooks/use-toast"
import { getCompanySettingsAction, updateCompanySettingsAction } from "@/app/actions"
import type { CompanySettings, BankDetails, CompanyProfile, CompanyKey } from "@/lib/types"
import { Skeleton } from "@/components/ui/skeleton"
import { BankAccountDialog } from "@/components/bank-account-dialog"
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs"
import { MakkaLogo } from "@/components/icons/MakkaLogo"
import { MigLogo } from "@/components/icons/MigLogo"
import { FibcoLogo } from "@/components/icons/FibcoLogo"

function SubmitButton({ isPending, children }: { isPending: boolean, children: React.ReactNode }) {
    return (
        <Button type="submit" disabled={isPending}>
            {isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            {children}
        </Button>
    )
}

function CompanyProfileForm({ companyKey, profile, isPending, onSubmit }: { companyKey: CompanyKey, profile: CompanyProfile, isPending: boolean, onSubmit: (e: React.FormEvent<HTMLFormElement>) => void }) {
    return (
        <form onSubmit={onSubmit} className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
             <input type="hidden" name="companyKey" value={companyKey} />
             <Card>
                <CardHeader>
                    <CardTitle className="flex items-center gap-2"><Building className="h-5 w-5"/> Company Logo</CardTitle>
                    <CardDescription>Update the logo for documents.</CardDescription>
                </CardHeader>
                <CardContent>
                    <div className="space-y-4">
                        <div>
                            <Label>Company Logo</Label>
                            <div className="mt-2 flex items-center gap-4">
                                {profile.logoUrl ? (
                                    <Image src={profile.logoUrl} alt="Company Logo" width={128} height={40} className="rounded-md bg-muted p-2" />
                                ) : (
                                    <div className="h-16 w-32 rounded-md bg-muted flex items-center justify-center text-sm text-muted-foreground">No Logo</div>
                                )}
                                <Input id={`logo-${companyKey}`} name="logo" type="file" accept="image/*" />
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
                            <Label htmlFor={`companyName-${companyKey}`}>Company Name</Label>
                            <Input id={`companyName-${companyKey}`} name="name" defaultValue={profile.name} placeholder="e.g. ExportFlow Inc." />
                        </div>
                         <div className="space-y-2">
                            <Label htmlFor={`companyAddress-${companyKey}`}>Company Address</Label>
                            <Input id={`companyAddress-${companyKey}`} name="address" defaultValue={profile.address} placeholder="e.g. 123 Export Lane, Commerce City" />
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                            <div className="space-y-2">
                                <Label htmlFor={`companyPhone-${companyKey}`}>Company Phone</Label>
                                <Input id={`companyPhone-${companyKey}`} name="phone" defaultValue={profile.phone} placeholder="e.g. +1-555-123-4567" />
                            </div>
                            <div className="space-y-2">
                                <Label htmlFor={`companyEmail-${companyKey}`}>Company Email</Label>
                                <Input id={`companyEmail-${companyKey}`} name="email" defaultValue={profile.email} placeholder="e.g. contact@exportflow.com" />
                            </div>
                            <div className="space-y-2">
                                <Label htmlFor={`companyWebsite-${companyKey}`}>Company Website</Label>
                                <Input id={`companyWebsite-${companyKey}`} name="website" defaultValue={profile.website} placeholder="e.g. www.exportflow.com" />
                            </div>
                        </div>
                        <SubmitButton isPending={isPending}>Save {profile.name} Info</SubmitButton>
                    </div>
                </CardContent>
            </Card>
        </form>
    );
}

export default function CompanySettingsPage() {
  const { toast } = useToast()
  const [settings, setSettings] = useState<CompanySettings | null>(null)
  const [isPending, startTransition] = useTransition();
  const [isBankAccountDialogOpen, setBankAccountDialogOpen] = useState(false);
  const [editingBankAccount, setEditingBankAccount] = useState<BankDetails | undefined>(undefined);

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

  const handleProfileSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);
    
    startTransition(async () => {
        const result = await updateCompanySettingsAction(formData);
        if (result.success) {
          toast({ title: 'Success', description: result.message });
          fetchSettings();
        } else {
          toast({ variant: 'destructive', title: 'Error', description: result.message });
        }
        
        // Reset the file input after submission
        const logoInput = form.elements.namedItem('logo') as HTMLInputElement;
        if (logoInput) {
            logoInput.value = '';
        }
    });
  };
  
  const handleOtherSettingsSubmit = (event: React.FormEvent<HTMLFormElement>) => {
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

  const handleOpenBankAccountDialog = (bankAccount?: BankDetails) => {
    setEditingBankAccount(bankAccount);
    setBankAccountDialogOpen(true);
  }
  
  if (!settings) {
    return (
        <div className="space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
                <Skeleton className="h-64 w-full" />
                <Skeleton className="h-96 w-full" />
                <Skeleton className="h-64 w-full" />
            </div>
        </div>
    )
  }

  const companyKeys = Object.keys(settings.companyProfiles) as CompanyKey[];

  return (
    <>
      <div className="space-y-6">
        <Tabs defaultValue="Makka" className="w-full">
            <TabsList className="grid w-full grid-cols-3">
                <TabsTrigger value="Makka"><MakkaLogo className="h-4 mr-2"/>Makka</TabsTrigger>
                <TabsTrigger value="MIG"><MigLogo className="h-4 mr-2"/>MIG</TabsTrigger>
                <TabsTrigger value="Fibcoglobal"><FibcoLogo className="h-4 mr-2"/>Fibco Global</TabsTrigger>
            </TabsList>
            {companyKeys.map(key => (
                 <TabsContent key={key} value={key} className="mt-6">
                    <CompanyProfileForm
                        companyKey={key}
                        profile={settings.companyProfiles[key]}
                        isPending={isPending}
                        onSubmit={handleProfileSubmit}
                    />
                 </TabsContent>
            ))}
        </Tabs>
        
        <form onSubmit={handleOtherSettingsSubmit}>
             <Card>
                <CardHeader>
                    <CardTitle className="flex items-center gap-2"><FileText className="h-5 w-5"/> Global Document Defaults</CardTitle>
                    <CardDescription>Set default header and footer content for generated documents across all companies.</CardDescription>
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
                        <SubmitButton isPending={isPending}>Save Global Defaults</SubmitButton>
                    </div>
                </CardContent>
            </Card>
        </form>

        <Card>
            <CardHeader className="flex flex-row items-center justify-between">
                <div>
                    <CardTitle className="flex items-center gap-2"><Landmark className="h-5 w-5"/> Bank Accounts</CardTitle>
                    <CardDescription>Manage your company's bank accounts for Proforma Invoices.</CardDescription>
                </div>
                <Button onClick={() => handleOpenBankAccountDialog()}>
                    <PlusCircle className="mr-2 h-4 w-4"/>
                    Add Account
                </Button>
            </CardHeader>
            <CardContent>
                <div className="space-y-4">
                    {settings.bankAccounts.map((account) => (
                        <div key={account.id} className="p-4 border rounded-md bg-muted/50 flex justify-between items-start">
                            <div>
                                <h4 className="font-semibold">{account.bankName} ({account.currency})</h4>
                                <div className="text-sm text-muted-foreground mt-2 grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1">
                                    <div><span className="font-medium text-foreground">Account Name:</span> {account.accountName}</div>
                                    <div><span className="font-medium text-foreground">Account #:</span> {account.accountNumber}</div>
                                    <div><span className="font-medium text-foreground">SWIFT/BIC:</span> {account.swiftBic}</div>
                                    <div><span className="font-medium text-foreground">IBAN:</span> {account.iban}</div>
                                </div>
                            </div>
                            <Button variant="ghost" size="icon" onClick={() => handleOpenBankAccountDialog(account)}>
                                <Pencil className="h-4 w-4" />
                                <span className="sr-only">Edit Account</span>
                            </Button>
                        </div>
                    ))}
                    {settings.bankAccounts.length === 0 && (
                        <p className="text-sm text-center text-muted-foreground py-4">No bank accounts configured.</p>
                    )}
                </div>
            </CardContent>
        </Card>
      </div>
      <BankAccountDialog
        isOpen={isBankAccountDialogOpen}
        onOpenChange={setBankAccountDialogOpen}
        onSuccess={fetchSettings}
        bankAccount={editingBankAccount}
      />
    </>
  )
}
