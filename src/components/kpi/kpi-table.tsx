
'use client';

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { OrderKpiData, KpiValue } from "@/lib/kpi-utils";

interface KpiTableProps {
  data: OrderKpiData[];
}

const renderDays = (kpi: KpiValue) => {
    if (kpi.actual === null) {
        return <span className="text-muted-foreground">-</span>;
    }
    const varianceColor = 
        kpi.variance <= 0 ? "text-green-600 dark:text-green-400" : "text-red-600 dark:text-red-400";
    const varianceSign = kpi.variance > 0 ? "+" : "";

    return (
        <div className="flex flex-col">
            <span className="font-medium">{kpi.actual} day{kpi.actual !== 1 ? 's' : ''}</span>
            <span className={`text-xs ${varianceColor}`}>
                ({varianceSign}{kpi.variance} vs target)
            </span>
        </div>
    );
}

export function KpiTable({ data }: KpiTableProps) {
  if (!data || data.length === 0) {
    return <p className="text-center text-muted-foreground py-8">No order data available to calculate KPIs.</p>;
  }

  const kpiKeys = Object.keys(data[0].kpis) as (keyof typeof data[0]['kpis'])[];
  const kpiLabels = data[0].kpiLabels;

  return (
    <div className="rounded-md border">
        <Table>
            <TableHeader>
                <TableRow>
                    <TableHead className="min-w-[120px]">Order Code</TableHead>
                    {kpiKeys.map(key => (
                        <TableHead key={key}>{kpiLabels[key]}</TableHead>
                    ))}
                </TableRow>
            </TableHeader>
            <TableBody>
                {data.map((order) => (
                    <TableRow key={order.orderId}>
                        <TableCell className="font-mono font-medium">{order.orderCode}</TableCell>
                        {kpiKeys.map(key => (
                           <TableCell key={`${order.orderId}-${key}`}>
                                {renderDays(order.kpis[key])}
                           </TableCell>
                        ))}
                    </TableRow>
                ))}
            </TableBody>
        </Table>
    </div>
  );
}
