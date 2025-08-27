
"use client";

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useSearchParams, useRouter } from 'next/navigation';
import {
  ChevronLeft,
  FileText,
  ClipboardList,
  FileSignature,
  Info,
  Landmark,
  ShoppingCart,
  Circle,
  ChevronRight
} from 'lucide-react';
import { motion } from 'framer-motion';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { OrderDocuments } from "@/components/order-documents";
import { OrderQuotation } from "@/components/workflow/order-quotation";
import { OrderDetails } from "@/components/workflow/order-details";
import { OrderProformaInvoice } from "@/components/workflow/order-proforma-invoice";
import { OrderSalesOrder } from "@/components/workflow/order-sales-order";

import type { ExportOrderWithClient, CompanySettings } from "@/lib/types";
import { cn } from '@/lib/utils';
import { MakkaLogo } from './icons/MakkaLogo';
import { MigLogo } from './icons/MigLogo';
import { FibcoLogo } from './icons/FibcoLogo';

interface ExportOrderDetailsPageProps {
  orderData: ExportOrderWithClient;
  settings: CompanySettings;
}

const companyConfig = {
    Makka: { color: "bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-200" },
    MIG: { color: "bg-red-100 text-red-800 dark:bg-red-900/50 dark:text-red-300" },
    Fibcoglobal: { color: "bg-blue-100 text-blue-800 dark:bg-blue-900/50 dark:text-blue-300" },
};

type TabValue = 'details' | 'quotation' | 'pi' | 'sales-order' | 'documents';

const TabProgressIndicator = ({ status }: { status: 'completed' | 'in-progress' | 'pending' }) => {
    if (status === 'completed') {
        // The styling is now on the tab itself, so we don't need a separate icon.
        return null; 
    }
    if (status === 'in-progress') {
        return (
            <motion.div
                animate={{ scale: [1, 1.2, 1], opacity: [1, 0.7, 1] }}
                transition={{ duration: 1.5, repeat: Infinity }}
            >
                <Circle className="h-4 w-4 text-blue-500 fill-blue-500" />
            </motion.div>
        );
    }
    return <Circle className="h-4 w-4 text-muted-foreground/50" />;
}

export function ExportOrderDetailsPage({ orderData: initialOrderData, settings }: ExportOrderDetailsPageProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const defaultTab = (searchParams.get('tab') as TabValue) || 'details';
  const [activeTab, setActiveTab] = useState<TabValue>(defaultTab);
  const [orderData, setOrderData] = useState(initialOrderData);

  useEffect(() => {
    setActiveTab(defaultTab);
  }, [defaultTab]);

  useEffect(() => {
    setOrderData(initialOrderData);
  }, [initialOrderData]);
  
  const navigateToTab = (tab: TabValue) => {
    router.push(`/export-orders/${orderData.id}?tab=${tab}`, { scroll: false });
  };

  const handleDataChange = (updatedOrder: ExportOrderWithClient) => {
    setOrderData(updatedOrder);
  }
  
  const handleQuotationConfirmed = (updatedOrder: ExportOrderWithClient) => {
    handleDataChange(updatedOrder);
    navigateToTab('pi');
  }
  
  const orderStatusIndex = [
    'Draft', 'Quoted', 'Confirmed', 'PI Generated', 'Payment Received', 'SO Generated', 'Completed'
  ].indexOf(orderData.status);

  const getTabStatus = (tabIndex: number): 'completed' | 'in-progress' | 'pending' => {
    if (orderStatusIndex > tabIndex) return 'completed';
    if (orderStatusIndex === tabIndex) return 'in-progress';
    return 'pending';
  };
  
  const tabStatuses = {
      details: getTabStatus(-1), // Always complete
      quotation: getTabStatus(0),
      pi: getTabStatus(2),
      'sales-order': getTabStatus(4),
      documents: orderData.status === 'Completed' ? 'completed' : getTabStatus(5),
  };
  
  const isQuotationDisabled = false;
  const isPIDisabled = orderStatusIndex < 2;
  const isSalesOrderDisabled = orderStatusIndex < 4;
  const isDocumentsDisabled = orderStatusIndex < 5;
  const { color: companyColorClass } = companyConfig[orderData.company as keyof typeof companyConfig];


  return (
    <div className="space-y-6">
      <div>
        <Button variant="ghost" asChild className="-ml-4">
          <Link href="/export-orders">
            <ChevronLeft className="mr-2 h-4 w-4" />
            Back to Orders
          </Link>
        </Button>
      </div>

      <Card>
          <CardHeader className="flex flex-row items-start justify-between">
              <div>
                  <CardTitle className="font-headline tracking-tight text-3xl">{orderData.orderCode}</CardTitle>
                  <CardDescription>
                      {orderData.clientName} to {orderData.destinationCountry}
                  </CardDescription>
              </div>
              <div className="text-right flex flex-col items-end gap-2">
                 <Badge variant="outline" className={cn("border-transparent font-semibold", companyColorClass)}>
                    {orderData.company}
                 </Badge>
                <Badge variant="outline" className="flex items-center w-fit">
                    <span className={cn('h-2 w-2 rounded-full mr-2', 
                        orderStatusIndex > 4 ? 'bg-green-500' :
                        orderStatusIndex === 4 ? 'bg-purple-500' :
                        orderStatusIndex === 3 ? 'bg-orange-500' :
                        orderStatusIndex === 2 ? 'bg-blue-500' :
                        orderStatusIndex === 1 ? 'bg-yellow-500' :
                        'bg-gray-400'
                      )}></span>
                    {orderData.status}
                </Badge>
              </div>
          </CardHeader>
           {orderData.status === "SO Generated" && (
                <CardContent>
                    <div className="bg-primary/10 border-l-4 border-primary text-primary-foreground p-4 rounded-md flex items-center justify-between">
                        <div>
                            <h3 className="font-semibold text-primary">Ready for Logistics</h3>
                            <p className="text-sm text-primary/80">This order's Sales Order has been generated. It's now ready for the logistics workflow.</p>
                        </div>
                        <Button asChild>
                            <Link href={`/export-logistics/${orderData.id}`}>
                                Proceed to Logistics <ChevronRight className="ml-2 h-4 w-4"/>
                            </Link>
                        </Button>
                    </div>
                </CardContent>
            )}
      </Card>

      <Tabs value={activeTab} onValueChange={(value) => navigateToTab(value as TabValue)} className="w-full">
        <div className="overflow-x-auto pb-1">
          <TabsList className="w-full md:grid md:w-full md:grid-cols-5 inline-flex">
            <TabsTrigger value="details" className={cn(tabStatuses.details === 'completed' && 'data-[state=inactive]:bg-green-500/10 data-[state=inactive]:text-green-800 dark:data-[state=inactive]:text-green-300')}><TabProgressIndicator status={tabStatuses.details} /><Info className="mr-2 h-4 w-4" /> Order Details</TabsTrigger>
            <TabsTrigger value="quotation" disabled={isQuotationDisabled} className={cn(tabStatuses.quotation === 'completed' && 'data-[state=inactive]:bg-green-500/10 data-[state=inactive]:text-green-800 dark:data-[state=inactive]:text-green-300')}><TabProgressIndicator status={tabStatuses.quotation} /><FileSignature className="mr-2 h-4 w-4" /> Quotation</TabsTrigger>
            <TabsTrigger value="pi" disabled={isPIDisabled} className={cn(tabStatuses.pi === 'completed' && 'data-[state=inactive]:bg-green-500/10 data-[state=inactive]:text-green-800 dark:data-[state=inactive]:text-green-300')}><TabProgressIndicator status={tabStatuses.pi} /><Landmark className="mr-2 h-4 w-4" /> Proforma Invoice</TabsTrigger>
            <TabsTrigger value="sales-order" disabled={isSalesOrderDisabled} className={cn(tabStatuses['sales-order'] === 'completed' && 'data-[state=inactive]:bg-green-500/10 data-[state=inactive]:text-green-800 dark:data-[state=inactive]:text-green-300')}><TabProgressIndicator status={tabStatuses['sales-order']} /><ShoppingCart className="mr-2 h-4 w-4" /> Sales Order</TabsTrigger>
            <TabsTrigger value="documents" disabled={isDocumentsDisabled} className={cn(tabStatuses.documents === 'completed' && 'data-[state=inactive]:bg-green-500/10 data-[state=inactive]:text-green-800 dark:data-[state=inactive]:text-green-300')}><TabProgressIndicator status={tabStatuses.documents} /><FileText className="mr-2 h-4 w-4" /> Documents</TabsTrigger>
          </TabsList>
        </div>
        <TabsContent value="details">
            <OrderDetails orderData={orderData} onDataChange={handleDataChange} onNavigate={navigateToTab}/>
        </TabsContent>
        <TabsContent value="quotation">
            <OrderQuotation order={orderData} settings={settings} onOrderUpdate={handleDataChange} onQuotationConfirmed={handleQuotationConfirmed} onNavigate={navigateToTab}/>
        </TabsContent>
        <TabsContent value="pi">
            <OrderProformaInvoice order={orderData} settings={settings} onDataChange={handleDataChange} onNavigate={navigateToTab}/>
        </TabsContent>
        <TabsContent value="sales-order">
            <OrderSalesOrder order={orderData} settings={settings} onDataChange={handleDataChange} onNavigate={navigateToTab} />
        </TabsContent>
        <TabsContent value="documents">
            <OrderDocuments orderData={orderData} onDataChange={handleDataChange} />
        </TabsContent>
      </Tabs>
    </div>
  );
}
