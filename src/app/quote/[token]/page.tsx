
'use client';

import { useState, useEffect, use } from 'react';
import { useParams, notFound } from "next/navigation";
import { getPublicQuotationByTokenAction, generateQuotationPreviewAction } from "@/app/actions";
import { AppLogo } from "@/components/app-logo";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { format, isBefore } from "date-fns";
import { Download, CheckCircle, ShieldX } from 'lucide-react';
import jsPDF from 'jspdf';
import html2canvas from 'html2canvas';

interface QuotationData {
    quotation: any;
    companySettings: any;
    htmlContent: string;
    orderCode: string;
}

export default function PublicQuotePage() {
    const params = useParams();
    const token = params.token as string;

    const [data, setData] = useState<QuotationData | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        if (!token) return;

        async function fetchData() {
            try {
                const result = await getPublicQuotationByTokenAction(token);

                if (!result || !result.success || !result.quotation || !result.quotation.order) {
                    setError(result?.message || "Quotation not found or has expired.");
                    setLoading(false);
                    return;
                }
                
                const { quotation, companySettings } = result;
                const { order } = quotation;
                
                const generatedHtmlResult = await generateQuotationPreviewAction(order.id, order.data);
                
                if (!generatedHtmlResult.success || !generatedHtmlResult.document) {
                    setError(generatedHtmlResult.message || "Could not generate the quotation preview.");
                    setLoading(false);
                    return;
                }

                setData({
                    quotation,
                    companySettings,
                    htmlContent: generatedHtmlResult.document.content,
                    orderCode: order.orderCode,
                });

            } catch (e) {
                setError("An unexpected error occurred while loading the quotation.");
            } finally {
                setLoading(false);
            }
        }

        fetchData();
    }, [token]);

    const handleSaveAsPdf = () => {
        const iframe = document.getElementById('quotation-iframe') as HTMLIFrameElement;
        const iframeDoc = iframe?.contentWindow?.document.getElementById('quotation-content');
        
        if (iframeDoc && data) {
          html2canvas(iframeDoc, { scale: 2, useCORS: true }).then((canvas) => {
            const imgData = canvas.toDataURL('image/png');
            const pdf = new jsPDF('p', 'mm', 'a4');
            const pdfWidth = pdf.internal.pageSize.getWidth();
            const canvasWidth = canvas.width;
            const ratio = pdfWidth / canvasWidth;
            const pdfHeight = canvas.height * ratio;
            
            pdf.addImage(imgData, 'PNG', 0, 0, pdfWidth, pdfHeight);
            pdf.save(`Quotation_${data.orderCode}.pdf`);
          });
        }
    };
    
    if (loading) {
        return (
            <div className="flex flex-col items-center justify-center min-h-screen bg-background p-4 sm:p-6">
                <div className="w-full max-w-5xl space-y-4">
                    <Skeleton className="h-20 w-full" />
                    <Skeleton className="h-[80vh] w-full" />
                </div>
            </div>
        )
    }

    if (error) {
        return (
             <div className="flex items-center justify-center min-h-screen bg-background">
                <div className="text-center p-8 bg-card rounded-lg shadow-lg max-w-md mx-4">
                  <AppLogo />
                  <h2 className="mt-6 text-2xl font-bold text-destructive uppercase flex items-center justify-center gap-2">
                    <ShieldX/>
                    Error Loading Quotation
                  </h2>
                  <p className="text-muted-foreground mt-2">{error}</p>
                </div>
            </div>
        )
    }

    if (!data) return notFound();

    const isExpired = isBefore(new Date(data!.quotation.expiresAt), new Date());

    if (isExpired) {
        return (
          <div className="flex items-center justify-center min-h-screen bg-background">
              <div className="text-center p-8 bg-card rounded-lg shadow-lg max-w-md mx-4">
                <AppLogo />
                <h2 className="mt-6 text-2xl font-bold text-destructive uppercase flex items-center justify-center gap-2">
                    <ShieldX/>
                    Quotation Expired
                </h2>
                <p className="text-muted-foreground mt-2">This quotation link is no longer valid. Please contact us for a new one.</p>
              </div>
          </div>
        )
    }

    return (
        <div className="bg-background min-h-screen py-6 sm:py-8 px-4 sm:px-6 lg:px-8">
            <header className="max-w-5xl mx-auto mb-6 p-4 bg-card rounded-lg shadow-md flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                <AppLogo />
                <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4">
                     <Badge className="bg-green-100 text-green-800 hover:bg-green-100/80 text-sm py-2 px-4 uppercase border-green-200">
                        <CheckCircle className="mr-2 h-5 w-5"/>
                        VALID
                        <span className="font-normal lowercase text-green-600 ml-2">(until {format(new Date(data!.quotation.expiresAt), 'PPP')})</span>
                    </Badge>
                    <Button onClick={handleSaveAsPdf} className="uppercase font-bold tracking-wider w-full sm:w-auto">
                        <Download className="mr-2 h-5 w-5"/>
                        SAVE AS PDF
                    </Button>
                </div>
            </header>
            <main className="max-w-5xl mx-auto bg-white shadow-lg rounded-lg overflow-hidden">
                <iframe
                    id="quotation-iframe"
                    srcDoc={data.htmlContent}
                    className="w-full border-0"
                    style={{ height: 'calc(100vh - 180px)', minHeight: '800px' }}
                    title={`Quotation ${data.orderCode}`}
                />
            </main>
        </div>
    );
}
