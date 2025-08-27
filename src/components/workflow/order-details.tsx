
"use client"

import { useState, useTransition } from 'react';
import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { useToast } from "@/hooks/use-toast";
import { Loader2, Save, Building, Replace, ShieldCheck, Sparkles, AlertTriangle, CheckCircle, List, Ship, Anchor, Truck, Plane, FileText, Layers, Send, ChevronRight } from 'lucide-react';
import type { ExportOrderWithClient } from '@/lib/types';
import { updateOrderDataAction, analyzeRiskAction } from '@/app/actions';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Alert, AlertDescription, AlertTitle } from '../ui/alert';
import { Badge } from '../ui/badge';
import { ScrollArea } from '../ui/scroll-area';

const orderDetailsSchema = z.object({
  goodsType: z.string().min(1, "Goods type is required."),
  exportType: z.enum(["EGY Origin", "Non-EGY Origin", "Mixed (EGY & Non-EGY)", "Direct Sale"]),
});

type OrderDetailsFormValues = z.infer<typeof orderDetailsSchema>;

interface RiskAnalysis {
    overallRiskLevel: "Low" | "Medium" | "High";
    riskSummary: string;
    recommendedActions: string[];
}

interface OrderDetailsProps {
    orderData: ExportOrderWithClient;
    onDataChange: (updatedOrder: ExportOrderWithClient) => void;
    onNavigate: (tab: 'details' | 'quotation' | 'pi' | 'sales-order' | 'workflow' | 'documents') => void;
}

export function OrderDetails({ orderData, onDataChange, onNavigate }: OrderDetailsProps) {
    const { toast } = useToast();
    const [isPending, startTransition] = useTransition();
    const [isAnalyzing, startAnalyzingTransition] = useTransition();
    const [analysis, setAnalysis] = useState<RiskAnalysis | null>(null);

    const form = useForm<OrderDetailsFormValues>({
        resolver: zodResolver(orderDetailsSchema),
        defaultValues: {
            goodsType: orderData.data.goodsType,
            exportType: orderData.data.exportType,
        },
    });

    const onSubmit = (values: OrderDetailsFormValues) => {
        startTransition(async () => {
            const result = await updateOrderDataAction(orderData.id, values);
            if (result.success) {
                toast({ title: "Success", description: "Order details have been updated." });
                const updatedOrder = { ...orderData, data: { ...orderData.data, ...values } };
                onDataChange(updatedOrder);
            } else {
                toast({ variant: "destructive", title: "Error", description: result.message });
            }
        });
    };

    const handleAnalyzeRisk = () => {
        startAnalyzingTransition(async () => {
            setAnalysis(null);
            const result = await analyzeRiskAction(orderData.id);
            if (result.success && result.analysis) {
                setAnalysis(result.analysis);
            } else {
                toast({ variant: 'destructive', title: 'Analysis Failed', description: result.message });
            }
        });
    };

    const riskColorClasses = {
        Low: "text-green-600 bg-green-500/10 border-green-500/50",
        Medium: "text-yellow-600 bg-yellow-500/10 border-yellow-500/50",
        High: "text-red-600 bg-red-500/10 border-red-500/50",
    }

    const parseLogistics = (actions: string[]) => {
        const logistics = {
            ports: [] as {type: string, name: string}[],
            shippingLines: [] as string[],
            documents: [] as string[],
            otherActions: [] as string[]
        };
        const portRegex = /(sea port|air port|land border port): (.*)/i;
        const shippingLineRegex = /(shipping lines|carriers): (.*)/i;

        actions.forEach(action => {
            const portMatch = action.match(portRegex);
            if (portMatch) {
                const portType = portMatch[1].toLowerCase();
                const portNames = portMatch[2].split(',').map(p => p.trim());
                portNames.forEach(name => {
                    logistics.ports.push({ type: portType, name });
                });
                return;
            }

            const shippingLineMatch = action.match(shippingLineRegex);
            if(shippingLineMatch) {
                logistics.shippingLines = shippingLineMatch[2].split(/, | or /).map(s => s.trim());
                return;
            }

            if (action.toLowerCase().startsWith("ensure") || action.toLowerCase().startsWith("double-check") || action.toLowerCase().includes("certificate")) {
                logistics.documents.push(action);
                return;
            }
            
            logistics.otherActions.push(action);
        });

        return logistics;
    };

    const parsedLogistics = analysis ? parseLogistics(analysis.recommendedActions) : null;

    return (
        <div className="space-y-6 mt-4">
            <Card>
                <CardHeader>
                    <CardTitle>Core Order Details</CardTitle>
                    <CardDescription>Manage the fundamental details of this export order.</CardDescription>
                </CardHeader>
                <CardContent>
                    <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div className="space-y-2">
                                <Label>Client</Label>
                                <Input value={orderData.clientName} disabled />
                            </div>
                            <div className="space-y-2">
                                <Label>Destination Country</Label>
                                <Input value={orderData.destinationCountry} disabled />
                            </div>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div className="space-y-2">
                                <Label htmlFor="goodsType">Type of Goods</Label>
                                <Input id="goodsType" {...form.register('goodsType')} />
                            </div>
                            <div className="space-y-2">
                                <Label>Export Type</Label>
                                <Controller
                                    control={form.control}
                                    name="exportType"
                                    render={({ field }) => (
                                        <Select onValueChange={field.onChange} value={field.value}>
                                            <SelectTrigger>
                                                <SelectValue placeholder="Select export type..." />
                                            </SelectTrigger>
                                            <SelectContent>
                                                <SelectItem value="EGY Origin">
                                                    <div className="flex items-center gap-2"><Building className="h-4 w-4" /> Egyptian Origin</div>
                                                </SelectItem>
                                                <SelectItem value="Non-EGY Origin">
                                                    <div className="flex items-center gap-2"><Replace className="h-4 w-4" /> Non-Egyptian Origin (Re-export)</div>
                                                </SelectItem>
                                                 <SelectItem value="Mixed (EGY & Non-EGY)">
                                                    <div className="flex items-center gap-2"><Layers className="h-4 w-4" /> Mixed (EGY & Non-EGY)</div>
                                                 </SelectItem>
                                                 <SelectItem value="Direct Sale">
                                                    <div className="flex items-center gap-2"><Send className="h-4 w-4" /> Direct Sale</div>
                                                 </SelectItem>
                                            </SelectContent>
                                        </Select>
                                    )}
                                />
                            </div>
                        </div>
                        
                        <div className="flex justify-end">
                            <Button type="submit" disabled={isPending}>
                                {isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                                <Save className="mr-2 h-4 w-4" /> Save Details
                            </Button>
                        </div>
                    </form>
                </CardContent>
                <CardFooter className="flex justify-end pt-4 border-t">
                    <Button onClick={() => onNavigate('quotation')}>
                        Next: Quotation <ChevronRight className="ml-2 h-4 w-4" />
                    </Button>
                </CardFooter>
            </Card>

            <Card>
                <CardHeader>
                    <CardTitle className="flex items-center gap-2"><ShieldCheck className="h-5 w-5"/> AI Risk Analysis & Logistics</CardTitle>
                    <CardDescription>
                        Analyze this order for potential compliance issues and get AI-powered logistics recommendations.
                    </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                    <Button onClick={handleAnalyzeRisk} disabled={isAnalyzing}>
                        {isAnalyzing && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                        <Sparkles className="mr-2 h-4 w-4" /> Analyze for Risks & Logistics
                    </Button>
                    <ScrollArea className="max-h-[70vh]">
                      {isAnalyzing && (
                          <div className="flex items-center text-muted-foreground pt-4">
                              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                              <span>Contacting compliance & logistics expert...</span>
                          </div>
                      )}

                      {analysis && parsedLogistics && (
                          <div className="pt-4 space-y-6 animate-in fade-in duration-500 pr-4">
                              <Alert className={riskColorClasses[analysis.overallRiskLevel]}>
                                  <AlertTriangle className="h-4 w-4" />
                                  <AlertTitle className="flex items-center gap-2">
                                      Overall Risk Level: {analysis.overallRiskLevel}
                                  </AlertTitle>
                                  <AlertDescription>
                                      {analysis.riskSummary}
                                  </AlertDescription>
                              </Alert>
                              
                              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                  <div>
                                      <h4 className="font-semibold mb-3 text-lg">Recommended Logistics</h4>
                                      <div className="space-y-4">
                                          <Card>
                                              <CardHeader className="p-4">
                                                  <CardTitle className="text-base flex items-center gap-2"><Anchor className="h-5 w-5"/> Nearest Ports</CardTitle>
                                              </CardHeader>
                                              <CardContent className="p-4 pt-0 space-y-2">
                                                  {parsedLogistics.ports.map((port, i) => (
                                                      <div key={i} className="flex items-center gap-3 text-sm">
                                                          {port.type.includes('sea') && <Anchor className="h-4 w-4 text-primary"/>}
                                                          {port.type.includes('air') && <Plane className="h-4 w-4 text-primary"/>}
                                                          {port.type.includes('land') && <Truck className="h-4 w-4 text-primary"/>}
                                                          <span className="font-medium capitalize">{port.type}:</span>
                                                          <span>{port.name}</span>
                                                      </div>
                                                  ))}
                                              </CardContent>
                                          </Card>
                                           <Card>
                                              <CardHeader className="p-4">
                                                  <CardTitle className="text-base flex items-center gap-2"><Ship className="h-5 w-5"/> Shipping Lines / Carriers</CardTitle>
                                              </CardHeader>
                                              <CardContent className="p-4 pt-0">
                                                  <div className="flex flex-wrap gap-2">
                                                      {parsedLogistics.shippingLines.map((line, i) => (
                                                          <Badge key={i} variant="secondary">{line}</Badge>
                                                      ))}
                                                  </div>
                                              </CardContent>
                                          </Card>
                                      </div>
                                  </div>
                                  <div>
                                      <h4 className="font-semibold mb-3 text-lg">Action Checklist</h4>
                                      <div className="space-y-4">
                                           <Card>
                                              <CardHeader className="p-4">
                                                  <CardTitle className="text-base flex items-center gap-2"><List className="h-5 w-5"/> Priority Actions</CardTitle>
                                              </CardHeader>
                                              <CardContent className="p-4 pt-0">
                                                  <ul className="space-y-2">
                                                      {parsedLogistics.otherActions.map((action, index) => (
                                                          <li key={index} className="flex items-start gap-2 text-sm">
                                                              <CheckCircle className="h-4 w-4 mt-0.5 text-green-500 shrink-0"/>
                                                              <span>{action}</span>
                                                          </li>
                                                      ))}
                                                  </ul>
                                              </CardContent>
                                          </Card>
                                           <Card>
                                              <CardHeader className="p-4">
                                                  <CardTitle className="text-base flex items-center gap-2"><FileText className="h-5 w-5"/> Document Requirements</CardTitle>
                                              </CardHeader>
                                              <CardContent className="p-4 pt-0">
                                                  <ul className="space-y-2">
                                                      {parsedLogistics.documents.map((doc, index) => (
                                                          <li key={index} className="flex items-start gap-2 text-sm">
                                                              <CheckCircle className="h-4 w-4 mt-0.5 text-green-500 shrink-0"/>
                                                              <span>{doc}</span>
                                                          </li>
                                                      ))}
                                                  </ul>
                                              </CardContent>
                                          </Card>
                                      </div>
                                  </div>
                              </div>
                          </div>
                      )}
                    </ScrollArea>
                </CardContent>
            </Card>
        </div>
    );
}
