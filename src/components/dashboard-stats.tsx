"use client";
import { BarChart2, CheckCircle, Globe, Package, PieChart, Users } from "lucide-react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, XAxis, YAxis } from "recharts";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ChartConfig, ChartContainer, ChartTooltip, ChartTooltipContent } from "@/components/ui/chart";
import dynamic from "next/dynamic";
import { Skeleton } from "./ui/skeleton";

// Dynamically import the WorldMapChart to avoid SSR issues
const WorldMapChart = dynamic(() => import("./world-map-chart"), {
    ssr: false,
    loading: () => <Skeleton className="h-[400px] w-full" />,
});


interface DashboardStatsProps {
    stats: {
        totalOrders: number;
        totalClients: number;
        completedOrders: number;
        countryChartData: { name: string; value: number }[];
        goodsChartData: { name: string; value: number }[];
    }
}

export function DashboardStats({ stats }: DashboardStatsProps) {
    const countryChartConfig: ChartConfig = {
        value: {
          label: "Exports",
        },
        ...stats.countryChartData.reduce((acc, { name }, index) => {
            const key = name.replace(/ /g, "");
            (acc as any)[key] = {
                label: name,
                color: `hsl(var(--chart-${(index % 5) + 1}))`,
            };
            return acc;
        }, {} as ChartConfig)
      }
    
      const goodsChartConfig: ChartConfig = {
        value: {
          label: "Shipments",
        },
        ...stats.goodsChartData.reduce((acc, { name }, index) => {
            const key = name.replace(/ /g, "");
            (acc as any)[key] = {
                label: name,
                color: `hsl(var(--chart-${(index % 5) + 1}))`,
            };
            return acc;
        }, {} as ChartConfig)
      }

    return (
        <div className="space-y-4">
            <h2 className="text-3xl font-bold tracking-tight font-headline">
                Dashboard
            </h2>
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <CardTitle className="text-sm font-medium">Total Orders</CardTitle>
                    <Package className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                    <div className="text-2xl font-bold">{stats.totalOrders}</div>
                    <p className="text-xs text-muted-foreground">All export orders in the system</p>
                </CardContent>
            </Card>
            <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <CardTitle className="text-sm font-medium">Active Clients</CardTitle>
                    <Users className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                    <div className="text-2xl font-bold">{stats.totalClients}</div>
                    <p className="text-xs text-muted-foreground">Number of unique clients with orders</p>
                </CardContent>
            </Card>
            <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <CardTitle className="text-sm font-medium">Completed Orders</CardTitle>
                    <CheckCircle className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                    <div className="text-2xl font-bold">{stats.completedOrders}</div>
                    <p className="text-xs text-muted-foreground">Successfully processed orders</p>
                </CardContent>
            </Card>
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <Card>
                <CardHeader>
                    <CardTitle className="flex items-center gap-2"><BarChart2 className="h-5 w-5"/> Exports by Country</CardTitle>
                    <CardDescription>Volume of exports to different countries.</CardDescription>
                </CardHeader>
                <CardContent className="pl-2">
                    <ChartContainer config={countryChartConfig} className="min-h-[250px] w-full">
                        <BarChart accessibilityLayer data={stats.countryChartData} layout="vertical" margin={{left: 10}}>
                            <CartesianGrid horizontal={false} />
                            <YAxis dataKey="name" type="category" tickLine={false} tickMargin={10} axisLine={false} />
                            <XAxis dataKey="value" type="number" hide />
                            <ChartTooltip cursor={{fill: 'hsl(var(--muted))'}} content={<ChartTooltipContent />} />
                            <Bar dataKey="value" layout="vertical" fill="hsl(var(--primary))" radius={4}>
                            </Bar>
                        </BarChart>
                    </ChartContainer>
                </CardContent>
            </Card>
            <Card>
                <CardHeader>
                    <CardTitle className="flex items-center gap-2"><PieChart className="h-5 w-5"/> Exports by Goods</CardTitle>
                     <CardDescription>Distribution of different goods types.</CardDescription>
                </CardHeader>
                <CardContent className="pl-2">
                    <ChartContainer config={goodsChartConfig} className="min-h-[250px] w-full">
                        <BarChart accessibilityLayer data={stats.goodsChartData} layout="vertical" margin={{left: 20}}>
                             <CartesianGrid horizontal={false} />
                             <YAxis dataKey="name" type="category" tickLine={false} tickMargin={10} axisLine={false} />
                             <XAxis dataKey="value" type="number" hide />
                             <ChartTooltip cursor={{fill: 'hsl(var(--muted))'}} content={<ChartTooltipContent />} />
                             <Bar dataKey="value" layout="vertical" fill="hsl(var(--chart-2))" radius={4}>
                             </Bar>
                         </BarChart>
                    </ChartContainer>
                </CardContent>
            </Card>
        </div>
        <Card>
            <CardHeader>
                <CardTitle className="flex items-center gap-2"><Globe className="h-5 w-5"/> Export Destinations</CardTitle>
                <CardDescription>A world map showing the countries with active export orders.</CardDescription>
            </CardHeader>
            <CardContent className="h-[400px] p-0">
                <WorldMapChart data={stats.countryChartData} />
            </CardContent>
        </Card>
      </div>
    );
}
