
"use client"

import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion"
import type { ExportOrderWithClient } from '@/lib/types';
import { Card, CardHeader, CardTitle } from './ui/card';
import { FileText, Coins, Shield, Ship, Package } from 'lucide-react';
import { LegalDocumentPrep } from './workflow/legal-document-prep';
import { LabelGeneration } from './workflow/label-generation';
import { ShippingDetails } from './workflow/shipping-details';
import { InsuranceDetails } from './workflow/insurance-details';
import { ClearanceDetails } from './workflow/clearance-details';

interface OrderWorkflowProps {
    orderData: ExportOrderWithClient;
}

export function OrderWorkflow({ orderData }: OrderWorkflowProps) {
    if (!orderData) return null;

    return (
        <div className="space-y-6 mt-4">
             <Accordion type="multiple" defaultValue={['item-1']} className="w-full space-y-4">
                <Card>
                    <AccordionItem value="item-1" className="border-b-0">
                        <CardHeader>
                            <AccordionTrigger className="p-0 hover:no-underline">
                                <CardTitle className="flex items-center gap-3 text-xl"><Package/>Step 1: Goods Preparation & Label Generation</CardTitle>
                            </AccordionTrigger>
                        </CardHeader>
                        <AccordionContent className="pt-0">
                            <LabelGeneration order={orderData} />
                        </AccordionContent>
                    </AccordionItem>
                </Card>

                <Card>
                    <AccordionItem value="item-2" className="border-b-0">
                    <CardHeader>
                        <AccordionTrigger className="p-0 hover:no-underline">
                            <CardTitle className="flex items-center gap-3 text-xl"><FileText/>Step 2: Legal Document Preparation</CardTitle>
                        </AccordionTrigger>
                    </CardHeader>
                    <AccordionContent>
                        <LegalDocumentPrep order={orderData} />
                    </AccordionContent>
                    </AccordionItem>
                </Card>

                <Card>
                    <AccordionItem value="item-3" className="border-b-0">
                    <CardHeader>
                        <AccordionTrigger className="p-0 hover:no-underline">
                            <CardTitle className="flex items-center gap-3 text-xl"><Ship/>Step 3: Shipping & Logistics</CardTitle>
                        </AccordionTrigger>
                    </CardHeader>
                    <AccordionContent>
                        <ShippingDetails order={orderData} />
                    </AccordionContent>
                    </AccordionItem>
                </Card>

                <Card>
                    <AccordionItem value="item-4" className="border-b-0">
                    <CardHeader>
                        <AccordionTrigger className="p-0 hover:no-underline">
                            <CardTitle className="flex items-center gap-3 text-xl"><Shield/>Step 4: Insurance Details</CardTitle>
                        </AccordionTrigger>
                    </CardHeader>
                    <AccordionContent>
                        <InsuranceDetails order={orderData} />
                    </AccordionContent>
                    </AccordionItem>
                </Card>
                
                <Card>
                    <AccordionItem value="item-5" className="border-b-0">
                    <CardHeader>
                        <AccordionTrigger className="p-0 hover:no-underline">
                            <CardTitle className="flex items-center gap-3 text-xl"><Coins/>Step 5: Clearance Details</CardTitle>
                        </AccordionTrigger>
                    </CardHeader>
                    <AccordionContent>
                        <ClearanceDetails order={orderData} />
                    </AccordionContent>
                    </AccordionItem>
                </Card>
            </Accordion>
        </div>
    )
}
