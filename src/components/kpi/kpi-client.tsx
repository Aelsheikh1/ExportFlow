
'use client';

import { useState } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent } from "@/components/ui/card";
import { KpiTable } from "./kpi-table";
import { KpiVisuals } from "./kpi-visuals";
import type { OrderKpiData } from "@/lib/kpi-utils";

interface KpiClientProps {
  initialData: OrderKpiData[];
}

export function KpiClient({ initialData }: KpiClientProps) {
    const [data, setData] = useState<OrderKpiData[]>(initialData);

    return (
        <Tabs defaultValue="table" className="w-full">
            <TabsList className="grid w-full grid-cols-2">
                <TabsTrigger value="table">KPI Table</TabsTrigger>
                <TabsTrigger value="visuals">Order-Level Analysis</TabsTrigger>
            </TabsList>
            <TabsContent value="table">
                <Card>
                    <CardContent className="pt-6">
                        <KpiTable data={data} />
                    </CardContent>
                </Card>
            </TabsContent>
            <TabsContent value="visuals">
                <KpiVisuals data={data} />
            </TabsContent>
        </Tabs>
    );
}
