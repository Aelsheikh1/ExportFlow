
"use client";

import { useState, useMemo } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { DigitalTwinToolbar } from "./DigitalTwinToolbar";
import { DigitalTwinFlow } from "./DigitalTwinFlow";
import { DigitalTwinDetailsSheet } from "./DigitalTwinDetailsSheet";
import type { ExportOrderForList, Client, TimelineStage } from "@/lib/types";
import { getTimelineStages } from "./timeline-logic";
import { Badge } from "@/components/ui/badge";
import Link from "next/link";

interface DigitalTwinViewProps {
  initialOrders: ExportOrderForList[];
  clients: Client[];
}

export function DigitalTwinView({ initialOrders, clients }: DigitalTwinViewProps) {
  const [orders, setOrders] = useState<ExportOrderForList[]>(initialOrders);
  const [selectedStage, setSelectedStage] = useState<TimelineStage | null>(null);
  const [isSheetOpen, setSheetOpen] = useState(false);

  // Filter state
  const [dateRange, setDateRange] = useState<any>();
  const [selectedClient, setSelectedClient] = useState("all");
  const [selectedCountry, setSelectedCountry] = useState("all");
  const [selectedStatus, setSelectedStatus] = useState("all");

  const distinctCountries = useMemo(() => Array.from(new Set(orders.map((o) => o.destinationCountry))).sort(), [orders]);

  const filteredOrders = useMemo(() => {
    return orders.filter((order) => {
      const orderDate = new Date(order.data.orderCreationDate || 0);
      if (dateRange?.from && orderDate < dateRange.from) return false;
      if (dateRange?.to && orderDate > dateRange.to) return false;
      if (selectedClient !== "all" && order.clientName !== selectedClient) return false;
      if (selectedCountry !== "all" && order.destinationCountry !== selectedCountry) return false;
      if (selectedStatus !== "all" && order.status !== selectedStatus) return false;
      return true;
    });
  }, [orders, dateRange, selectedClient, selectedCountry, selectedStatus]);

  const handleStageClick = (stage: TimelineStage) => {
    setSelectedStage(stage);
    setSheetOpen(true);
  };
  
  if (!orders) {
    return (
        <div className="space-y-4">
            <Skeleton className="h-10 w-1/4" />
            <Skeleton className="h-20 w-full" />
            <div className="space-y-6">
                <Skeleton className="h-32 w-full" />
                <Skeleton className="h-32 w-full" />
                <Skeleton className="h-32 w-full" />
            </div>
        </div>
    )
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-3xl font-bold tracking-tight font-headline">Order Digital Twin</h2>
        <p className="text-muted-foreground">
          Visualize the real-time journey of your export orders from placement to delivery.
        </p>
      </div>
      <DigitalTwinToolbar
        clients={clients}
        countries={distinctCountries}
        filters={{ dateRange, selectedClient, selectedCountry, selectedStatus }}
        onFilterChange={{ setDateRange, setSelectedClient, setSelectedCountry, setSelectedStatus }}
      />
      <div className="space-y-6">
        {filteredOrders.length > 0 ? (
          filteredOrders.map((order) => (
            <Card key={order.id}>
              <CardHeader>
                <div className="flex justify-between items-start">
                  <div>
                    <CardTitle className="font-headline tracking-tight hover:text-primary">
                        <Link href={`/export-orders/${order.id}`}>
                            {order.orderCode}
                        </Link>
                    </CardTitle>
                    <CardDescription>
                      {order.clientName} to {order.destinationCountry}
                    </CardDescription>
                  </div>
                  <Badge variant={order.status === 'Completed' ? 'default' : 'secondary'}>{order.status}</Badge>
                </div>
              </CardHeader>
              <CardContent>
                <DigitalTwinFlow
                  stages={getTimelineStages(order.status, order.data, order.generatedDocuments || [], order.uploadedDocuments || [])}
                  onStageClick={handleStageClick}
                />
              </CardContent>
            </Card>
          ))
        ) : (
          <Card>
            <CardContent className="py-12 text-center">
              <h3 className="text-lg font-medium">No Orders Found</h3>
              <p className="text-muted-foreground mt-2">
                Try adjusting your filters to find what you're looking for.
              </p>
            </CardContent>
          </Card>
        )}
      </div>

      <DigitalTwinDetailsSheet
        isOpen={isSheetOpen}
        onOpenChange={setSheetOpen}
        stage={selectedStage}
      />
    </div>
  );
}
