
import { getOrderById, getCompanySettings } from "@/lib/data";
import { notFound } from "next/navigation";
import { OrderWorkflow } from "@/components/workflow/order-workflow";
import { Button } from "@/components/ui/button";
import Link from 'next/link';
import { ChevronLeft, FileText, Package } from 'lucide-react';
import { Card, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

const companyConfig = {
    Makka: { color: "bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-200" },
    MIG: { color: "bg-red-100 text-red-800 dark:bg-red-900/50 dark:text-red-300" },
    Fibcoglobal: { color: "bg-blue-100 text-blue-800 dark:bg-blue-900/50 dark:text-blue-300" },
};

const statusColors: { [key: string]: string } = {
  "SO Generated": "bg-purple-500",
  "Legal Review": "bg-indigo-500",
  "Goods Prep": "bg-cyan-500",
  "Ready for Shipping": "bg-sky-500",
  "In Transit": "bg-lime-500",
  "Shipping": "bg-fuchsia-500",
  "Completed": "bg-green-500",
};

export default async function LogisticsDetailsPage({ params }: { params: { id: string } }) {
    const orderData = await getOrderById(params.id);
    const settings = await getCompanySettings();

    if (!orderData || !settings) {
        return notFound();
    }
    
    const { color: companyColorClass } = companyConfig[orderData.company as keyof typeof companyConfig];
    const statusColorClass = statusColors[orderData.status] || 'bg-gray-400';

    return (
        <div className="space-y-6">
            <div>
                <Button variant="ghost" asChild className="-ml-4">
                <Link href="/export-logistics">
                    <ChevronLeft className="mr-2 h-4 w-4" />
                    Back to Logistics Hub
                </Link>
                </Button>
            </div>
            <Card>
                <CardHeader>
                    <div className="flex justify-between items-start">
                         <div>
                            <CardTitle className="font-headline tracking-tight text-3xl">{orderData.orderCode}</CardTitle>
                            <CardDescription>
                                Logistics for {orderData.clientName} to {orderData.destinationCountry}
                            </CardDescription>
                        </div>
                        <div className="text-right flex flex-col items-end gap-2">
                             <Badge variant="outline" className={cn("border-transparent font-semibold", companyColorClass)}>
                                {orderData.company}
                             </Badge>
                            <Badge variant="outline" className="flex items-center w-fit">
                                <span className={cn('h-2 w-2 rounded-full mr-2', statusColorClass)}></span>
                                {orderData.status}
                            </Badge>
                        </div>
                    </div>
                </CardHeader>
            </Card>
            <OrderWorkflow orderData={orderData} />
        </div>
    );
}
