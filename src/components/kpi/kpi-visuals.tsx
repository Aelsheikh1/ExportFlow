
'use client';

import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from 'recharts';
import type { OrderKpiData } from "@/lib/kpi-utils";
import { BarChart3, Clock, FileDown, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "../ui/button";
import { useToast } from "@/hooks/use-toast";
import { assessOrderAction } from "@/app/actions";
import jsPDF from "jspdf";
import html2canvas from "html2canvas";

const CustomTooltip = ({ active, payload, label }: any) => {
    if (active && payload && payload.length) {
      const data = payload[0].payload;
      const variance = data.variance;
      const varianceColor = variance <= 0 ? "text-green-600" : "text-red-600";
      const varianceSign = variance > 0 ? "+" : "";

      return (
        <div className="bg-background/80 backdrop-blur-sm p-3 border rounded-lg shadow-lg">
          <p className="font-bold text-base">{label}</p>
          <p className="text-sm">Actual: <span className="font-semibold">{data.actual !== null ? `${data.actual} business days` : 'N/A'}</span></p>
          <p className="text-sm">Target: <span className="font-semibold">{data.target} business days</span></p>
          {data.actual !== null && (
            <p className={`text-sm font-bold ${varianceColor}`}>
              Variance: {varianceSign}{variance} days
            </p>
          )}
        </div>
      );
    }
  
    return null;
  };

interface KpiVisualsProps {
  data: OrderKpiData[];
}

export function KpiVisuals({ data }: KpiVisualsProps) {
    const { toast } = useToast();
    const [selectedOrderId, setSelectedOrderId] = useState<string | undefined>(data[0]?.orderId);
    const [isGeneratingPdf, setIsGeneratingPdf] = useState(false);

    const selectedOrderData = data.find(order => order.orderId === selectedOrderId);

    const chartData = selectedOrderData ? 
        Object.entries(selectedOrderData.kpis)
            .map(([key, value]) => ({
                name: selectedOrderData.kpiLabels[key as keyof typeof selectedOrderData.kpiLabels] || key,
                actual: value.actual,
                target: value.target,
                variance: value.variance,
            }))
            .filter(item => item.name !== 'Total Order Cycle')
        : [];
    
    const totalKpi = selectedOrderData?.kpis.totalCycleTime;

    const handleGeneratePdf = async () => {
        if (!selectedOrderData) {
            toast({ variant: 'destructive', title: 'Error', description: 'Please select an order first.' });
            return;
        }

        setIsGeneratingPdf(true);

        try {
            // The server action now handles fetching the full order data.
            const assessmentResult = await assessOrderAction(selectedOrderData.orderId);

            if (!assessmentResult.success || !assessmentResult.assessment) {
                throw new Error(assessmentResult.message || 'Failed to get AI assessment.');
            }

            // Prepare HTML for PDF
            const reportHtml = `
            <html>
                <head>
                    <title>KPI Report for ${selectedOrderData.orderCode}</title>
                    <style>
                        body { font-family: 'Helvetica', 'Arial', sans-serif; font-size: 10px; }
                        h1 { font-size: 20px; font-weight: bold; color: #29ABE2; border-bottom: 2px solid #29ABE2; padding-bottom: 5px; }
                        h2 { font-size: 16px; font-weight: bold; margin-top: 20px; border-bottom: 1px solid #ccc; padding-bottom: 3px; }
                        ul { padding-left: 20px; }
                        li { margin-bottom: 5px; }
                        table { width: 100%; border-collapse: collapse; margin-top: 10px; }
                        th, td { border: 1px solid #ddd; padding: 6px; text-align: left; }
                        th { background-color: #f2f2f2; }
                        .summary { background-color: #E5F6FD; padding: 15px; border-radius: 5px; margin-bottom: 20px; }
                        .summary-item { margin-bottom: 5px; }
                        .good { color: green; } .bad { color: red; }
                    </style>
                </head>
                <body>
                    <h1>KPI Performance Report</h1>
                    <div class="summary">
                        <div class="summary-item"><strong>Order Code:</strong> ${selectedOrderData.orderCode}</div>
                        <div class="summary-item"><strong>Client:</strong> ${selectedOrderData.clientName}</div>
                    </div>

                    <h2>AI Performance Assessment</h2>
                    <p><strong>Overall Summary:</strong> ${assessmentResult.assessment.overallSummary}</p>
                    <h3>What Went Well</h3>
                    <ul>${assessmentResult.assessment.whatWentWell.map((item: string) => `<li>${item}</li>`).join('')}</ul>
                    <h3>Areas for Improvement</h3>
                    <ul>${assessmentResult.assessment.areasForImprovement.map((item: string) => `<li>${item}</li>`).join('')}</ul>

                    <h2>KPI Breakdown (in Business Days)</h2>
                    <table>
                        <thead><tr><th>Step</th><th>Target</th><th>Actual</th><th>Variance</th></tr></thead>
                        <tbody>
                            ${chartData.map(item => `
                                <tr>
                                    <td>${item.name}</td>
                                    <td>${item.target}</td>
                                    <td>${item.actual ?? 'N/A'}</td>
                                    <td class="${item.actual === null ? '' : item.variance > 0 ? 'bad' : 'good'}">${item.actual === null ? 'N/A' : (item.variance > 0 ? '+' : '') + item.variance}</td>
                                </tr>
                            `).join('')}
                            <tr style="font-weight: bold; background-color: #f2f2f2;">
                                <td>Total Cycle Time</td>
                                <td>${totalKpi?.target}</td>
                                <td>${totalKpi?.actual ?? 'N/A'}</td>
                                <td class="${totalKpi?.actual === null ? '' : totalKpi && totalKpi.variance > 0 ? 'bad' : 'good'}">${totalKpi?.actual === null ? 'N/A' : (totalKpi && totalKpi.variance > 0 ? '+' : '') + totalKpi?.variance}</td>
                            </tr>
                        </tbody>
                    </table>
                </body>
            </html>
            `;
            
            const tempDiv = document.createElement('div');
            tempDiv.innerHTML = reportHtml;
            tempDiv.style.width = '800px';
            document.body.appendChild(tempDiv);
            
            html2canvas(tempDiv, { scale: 2 }).then((canvas) => {
                document.body.removeChild(tempDiv);
                const imgData = canvas.toDataURL('image/png');
                const pdf = new jsPDF('p', 'mm', 'a4');
                const pdfWidth = pdf.internal.pageSize.getWidth();
                const pdfHeight = pdf.internal.pageSize.getHeight();
                const imgWidth = canvas.width;
                const imgHeight = canvas.height;
                const ratio = Math.min(pdfWidth / imgWidth, pdfHeight / imgHeight);

                pdf.addImage(imgData, 'PNG', 0, 0, imgWidth * ratio, imgHeight * ratio);
                pdf.save(`KPI_Report_${selectedOrderData.orderCode}.pdf`);
            });

        } catch (error) {
            toast({
                variant: 'destructive',
                title: 'Report Generation Failed',
                description: error instanceof Error ? error.message : 'An unknown error occurred.',
            });
        } finally {
            setIsGeneratingPdf(false);
        }
    };

    return (
        <Card>
            <CardHeader>
                <CardTitle>Order-Level KPI Analysis</CardTitle>
                <CardDescription>Select an order to visualize its performance against configured targets.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
                <div className="flex flex-wrap gap-4 items-center justify-between">
                    <Select onValueChange={setSelectedOrderId} value={selectedOrderId}>
                        <SelectTrigger className="w-full md:w-[350px]">
                            <SelectValue placeholder="Select an order..." />
                        </SelectTrigger>
                        <SelectContent>
                            {data.map(order => (
                                <SelectItem key={order.orderId} value={order.orderId}>
                                    {order.orderCode} - {order.clientName}
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                     {selectedOrderData && (
                        <div className="flex items-center gap-4">
                            {totalKpi && totalKpi.actual !== null && (
                                <div className={cn("flex items-center gap-2 p-2 rounded-md bg-muted text-muted-foreground",
                                    totalKpi.variance <= 0 ? "bg-green-100 dark:bg-green-900/50" : "bg-red-100 dark:bg-red-900/50"
                                )}>
                                    <Clock className={cn("h-5 w-5", totalKpi.variance <= 0 ? "text-green-600" : "text-red-600")}/>
                                    <span className="font-medium">Total Cycle Time:</span>
                                    <span className={cn("font-bold text-lg", totalKpi.variance <= 0 ? "text-green-700 dark:text-green-300" : "text-red-700 dark:text-red-300")}>{totalKpi.actual} business days</span>
                                </div>
                            )}
                             <Button onClick={handleGeneratePdf} disabled={isGeneratingPdf}>
                                {isGeneratingPdf && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                                <FileDown className="mr-2 h-4 w-4"/>
                                Generate PDF Report
                            </Button>
                        </div>
                    )}
                </div>

                {selectedOrderData ? (
                    <div className="h-[600px] w-full">
                         <ResponsiveContainer width="100%" height="100%">
                            <BarChart data={chartData} layout="vertical" margin={{ top: 5, right: 30, left: 150, bottom: 5 }}>
                                <CartesianGrid strokeDasharray="3 3" horizontal={false} />
                                <XAxis type="number" unit=" days" />
                                <YAxis dataKey="name" type="category" width={200} tick={{ fontSize: 10, width: 190 }} interval={0} />
                                <Tooltip content={<CustomTooltip />} cursor={{ fill: 'hsl(var(--muted))' }} />
                                <Legend verticalAlign="top" height={36} />
                                <Bar dataKey="actual" name="Actual Days" fill="hsl(var(--chart-1))" radius={[0, 4, 4, 0]} />
                                <Bar dataKey="target" name="Target Days" fill="hsl(var(--chart-2))" radius={[0, 4, 4, 0]}/>
                            </BarChart>
                        </ResponsiveContainer>
                    </div>
                ) : (
                    <div className="h-[450px] flex flex-col items-center justify-center text-center bg-muted/50 rounded-lg">
                        <BarChart3 className="h-12 w-12 text-muted-foreground" />
                        <p className="mt-4 text-lg font-medium">Please select an order to view its KPI visuals.</p>
                        <p className="text-sm text-muted-foreground">Choose from the dropdown menu above.</p>
                    </div>
                )}
            </CardContent>
        </Card>
    );
}
