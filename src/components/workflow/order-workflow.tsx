
"use client"

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import type { CalendarEvent, ExportOrderWithClient } from '@/lib/types';
import { FileText, Coins, Shield, Ship, Package } from 'lucide-react';
import { LegalDocumentPrep } from './legal-document-prep';
import { LabelGeneration } from './label-generation';
import { ShippingDetails } from './shipping-details';
import { InsuranceDetails } from './insurance-details';
import { ClearanceDetails } from './clearance-details';
import { useEffect, useState } from "react";
import { Card, CardHeader, CardContent } from "../ui/card";
import { getCalendarEventsAction, addOrUpdateCalendarEventAction } from "@/app/actions";
import { useToast } from "@/hooks/use-toast";

interface OrderWorkflowProps {
    orderData: ExportOrderWithClient;
}

export function OrderWorkflow({ orderData }: OrderWorkflowProps) {
    const { toast } = useToast();
    const [localOrderData, setLocalOrderData] = useState(orderData);
    const [events, setEvents] = useState<CalendarEvent[]>([]);

    useEffect(() => {
        setLocalOrderData(orderData);
        getCalendarEventsAction().then(setEvents);
    }, [orderData]);

    const handleDataChange = (updatedData: Partial<ExportOrderWithClient['data']>) => {
        const newOrderData = {
            ...localOrderData,
            data: {
                ...localOrderData.data,
                ...updatedData
            }
        };
        setLocalOrderData(newOrderData);
    };

    const handleAddToCalendar = async (date: Date | undefined, title: string) => {
        if (!date) {
            toast({ variant: 'destructive', title: 'No Date Set', description: 'Please set a date before adding to the calendar.'});
            return;
        }

        const newEventData: Partial<CalendarEvent> = {
            title: `${localOrderData.orderCode} - ${title}`,
            start: date,
            allDay: true,
            backgroundColor: '#16a34a',
            borderColor: '#16a34a',
            extendedProps: {
                orderId: localOrderData.id,
                type: 'order'
            }
        };

        const result = await addOrUpdateCalendarEventAction(newEventData as CalendarEvent);
        if (result.success && result.event) {
            setEvents(prev => {
                const existingIndex = prev.findIndex(e => e.id === result.event!.id);
                if (existingIndex > -1) {
                    const updatedEvents = [...prev];
                    updatedEvents[existingIndex] = result.event!;
                    return updatedEvents;
                }
                return [...prev, result.event!];
            });
            toast({
                title: 'Added to Calendar',
                description: `${title} for order ${localOrderData.orderCode} has been noted on the calendar.`
            });
        } else {
            toast({
                variant: 'destructive',
                title: 'Error',
                description: 'Failed to add event to calendar.'
            });
        }
    }

    if (!localOrderData) return null;

    return (
        <Tabs defaultValue="goods-prep" className="w-full">
            <Card>
                <CardHeader className="p-4 border-b">
                    <TabsList className="grid w-full grid-cols-5 h-auto">
                        <TabsTrigger value="goods-prep"><Package className="mr-2 h-4 w-4" />Goods Prep</TabsTrigger>
                        <TabsTrigger value="legal-docs"><FileText className="mr-2 h-4 w-4" />Legal Docs</TabsTrigger>
                        <TabsTrigger value="shipping"><Ship className="mr-2 h-4 w-4" />Shipping</TabsTrigger>
                        <TabsTrigger value="insurance"><Shield className="mr-2 h-4 w-4" />Insurance</TabsTrigger>
                        <TabsTrigger value="clearance"><Coins className="mr-2 h-4 w-4" />Clearance</TabsTrigger>
                    </TabsList>
                </CardHeader>
                <CardContent className="pt-6">
                    <TabsContent value="goods-prep" className="mt-0">
                        <LabelGeneration order={localOrderData} onDataChange={handleDataChange} onAddToCalendar={handleAddToCalendar} />
                    </TabsContent>
                    <TabsContent value="legal-docs" className="mt-0">
                        <LegalDocumentPrep order={localOrderData} onDataChange={handleDataChange} onAddToCalendar={handleAddToCalendar} />
                    </TabsContent>
                    <TabsContent value="shipping" className="mt-0">
                        <ShippingDetails order={localOrderData} onDataChange={handleDataChange} onAddToCalendar={handleAddToCalendar} />
                    </TabsContent>
                    <TabsContent value="insurance" className="mt-0">
                        <InsuranceDetails order={localOrderData} onDataChange={handleDataChange} />
                    </TabsContent>
                    <TabsContent value="clearance" className="mt-0">
                        <ClearanceDetails order={localOrderData} onDataChange={handleDataChange} onAddToCalendar={handleAddToCalendar} />
                    </TabsContent>
                </CardContent>
            </Card>
        </Tabs>
    )
}
