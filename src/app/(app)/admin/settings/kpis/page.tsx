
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
import { Loader2, BarChart3, Save, Info } from "lucide-react"
import { useToast } from "@/hooks/use-toast"
import { getCompanySettingsAction, updateCompanySettingsAction } from "@/app/actions"
import type { CompanySettings, KpiSettings } from "@/lib/types"
import { Skeleton } from "@/components/ui/skeleton"
import { kpiStepDefinitions } from "@/lib/kpi-utils"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"

function SubmitButton({ isPending, children }: { isPending: boolean, children: React.ReactNode }) {
    return (
        <Button type="submit" disabled={isPending}>
            {isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            {children}
        </Button>
    )
}

export default function KpiSettingsPage() {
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

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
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
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-96 w-full" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
       <Alert>
            <Info className="h-4 w-4"/>
            <AlertTitle>How KPIs are Calculated</AlertTitle>
            <AlertDescription>
                All Key Performance Indicators (KPIs) are measured in business days, automatically excluding weekends (Fridays and Saturdays). This provides a more accurate reflection of operational lead times.
            </AlertDescription>
        </Alert>
        <Card>
            <CardHeader>
                <CardTitle className="flex items-center gap-2"><BarChart3 className="h-5 w-5"/> KPI Target Durations</CardTitle>
                <CardDescription>
                    Set the target number of business days for each step in the export workflow. These targets will be used to measure performance.
                </CardDescription>
            </CardHeader>
            <CardContent>
                <form onSubmit={handleSubmit} className="space-y-6">
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-x-6 gap-y-8">
                        {kpiStepDefinitions.map(step => (
                            <div key={step.key} className="space-y-2">
                                <Label htmlFor={`kpi-${step.key}`} className="font-semibold">{step.label}</Label>
                                <p className="text-xs text-muted-foreground -mt-1">{step.description}</p>
                                <div className="flex items-center gap-2">
                                    <Input
                                        id={`kpi-${step.key}`}
                                        name={`kpiSettings.${step.key}`}
                                        type="number"
                                        defaultValue={settings.kpiSettings?.[step.key as keyof KpiSettings] ?? step.defaultTarget}
                                        className="w-24"
                                    />
                                    <span className="text-sm text-muted-foreground">business days</span>
                                </div>
                            </div>
                        ))}
                    </div>
                    <div className="flex justify-end pt-6 border-t">
                        <SubmitButton isPending={isPending}>
                            <Save className="mr-2 h-4 w-4"/> Save KPI Settings
                        </SubmitButton>
                    </div>
                </form>
            </CardContent>
        </Card>
    </div>
  );
}
