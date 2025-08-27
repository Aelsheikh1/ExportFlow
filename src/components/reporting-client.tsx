
'use client';

import { useState } from "react";
import type { DateRange } from "react-day-picker";
import { format } from "date-fns";
import * as XLSX from 'xlsx';

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ScrollArea } from "@/components/ui/scroll-area";
import { FileSpreadsheet, FileDown, Calendar as CalendarIcon, Filter, Users, Globe } from "lucide-react";

import { cn } from "@/lib/utils";
import type { ExportOrderWithClient, Client } from "@/lib/types";

interface ReportingClientProps {
    orders: ExportOrderWithClient[];
    clients: Client[];
}

const allColumns: { key: string; label: string }[] = [
    { key: 'orderCode', label: 'Order Code' },
    { key: 'clientName', label: 'Client' },
    { key: 'status', label: 'Status' },
    { key: 'lastUpdated', label: 'Last Updated' },
    { key: 'destinationCountry', label: 'Destination' },
    { key: 'goodsType', label: 'Goods Type' },
    { key: 'archiveReason', label: 'Archive Reason' },
    { key: 'data.expoOrderNumber', label: 'EXPO Order Number' },
    { key: 'data.deliveryTerm', label: 'Delivery Term' },
    { key: 'data.paymentTerm', label: 'Payment Term' },
    { key: 'data.invoiceDate', label: 'Invoice Date' },
    { key: 'data.currency', label: 'Currency' },
    { key: 'data.totalAmount', label: 'Value' },
    { key: 'data.portOfLoading', label: 'Port of Loading' },
    { key: 'data.portOfDischarge', label: 'Port of Discharge' },
];

export function ReportingClient({ orders, clients }: ReportingClientProps) {
    // Global Filters
    const [date, setDate] = useState<DateRange | undefined>();
    const [selectedCountry, setSelectedCountry] = useState<string>('all');
    const [selectedClient, setSelectedClient] = useState<string>('all');

    // Custom Report State
    const [customStatus, setCustomStatus] = useState<string>('all');
    const [customGoodsType, setCustomGoodsType] = useState<string>('');
    const [selectedColumns, setSelectedColumns] = useState<string[]>(allColumns.map(c => c.key));
    
    const distinctCountries = Array.from(new Set(orders.map((o) => o.destinationCountry))).sort();
    
    const handleColumnSelection = (key: string, checked: boolean) => {
        setSelectedColumns(prev => 
            checked ? [...prev, key] : prev.filter(k => k !== key)
        );
    };

    const applyGlobalFilters = (orderList: ExportOrderWithClient[]) => {
        let filtered = [...orderList];

        if (date?.from && date?.to) {
            const fromDate = new Date(date.from.setHours(0, 0, 0, 0));
            const toDate = new Date(date.to.setHours(23, 59, 59, 999));
            filtered = filtered.filter(o => {
                const invoiceDate = new Date(o.data.invoiceDate);
                return invoiceDate >= fromDate && invoiceDate <= toDate;
            });
        }
        if (selectedClient !== 'all') {
            filtered = filtered.filter(o => o.clientName === selectedClient);
        }
        if (selectedCountry !== 'all') {
            filtered = filtered.filter(o => o.destinationCountry === selectedCountry);
        }
        return filtered;
    };

    const generateExcel = (data: ExportOrderWithClient[], fileName: string, columns: { key: string; label: string }[]) => {
        if (data.length === 0) {
            alert("No data for the selected criteria.");
            return;
        }

        const worksheetData = data.map(order => {
            const row: { [key: string]: any } = {};
            columns.forEach(col => {
                let value: any;
                if (col.key.startsWith('data.')) {
                    const dataKey = col.key.substring(5);
                    value = order.data[dataKey];
                } else {
                    value = (order as any)[col.key];
                }
                if (col.key === 'data.totalAmount') {
                    value = parseFloat(value) || 0;
                }
                row[col.label] = value ?? '';
            });
            return row;
        });

        const worksheet = XLSX.utils.json_to_sheet(worksheetData);
        worksheet['!cols'] = columns.map(col => ({ wch: Math.max(col.label.length, 15) }));
        
        const workbook = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(workbook, worksheet, 'Report');
        XLSX.writeFile(workbook, `${fileName}_${format(new Date(), 'yyyy-MM-dd')}.xlsx`);
    }

    const handleGenerateStandardReport = () => {
        const filteredOrders = applyGlobalFilters(orders);
        generateExcel(filteredOrders, 'Standard_Full_Report', allColumns);
    };

    const handleGenerateCustomReport = () => {
        let filteredOrders = applyGlobalFilters(orders);

        if (customStatus !== 'all') {
            filteredOrders = filteredOrders.filter(o => o.status === customStatus);
        }
        if (customGoodsType.trim() !== '') {
            filteredOrders = filteredOrders.filter(o => o.goodsType.toLowerCase().includes(customGoodsType.trim().toLowerCase()));
        }

        const columnsToExport = allColumns.filter(c => selectedColumns.includes(c.key));
        if (columnsToExport.length === 0) {
            alert("Please select at least one column to export.");
            return;
        }
        
        generateExcel(filteredOrders, 'Custom_Report', columnsToExport);
    }

    return (
        <div className="space-y-6">
            <div>
                <h2 className="text-3xl font-bold tracking-tight font-headline">Reporting Center</h2>
                <p className="text-muted-foreground">Generate and download reports for your export operations.</p>
            </div>
            
            <Card>
                <CardHeader>
                    <CardTitle className="flex items-center gap-2"><Filter className="h-5 w-5"/> Global Report Filters</CardTitle>
                    <CardDescription>Select filters to apply to all reports generated on this page.</CardDescription>
                </CardHeader>
                <CardContent>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        <div className="space-y-2">
                            <Label>Date Range</Label>
                            <Popover>
                                <PopoverTrigger asChild>
                                <Button
                                    id="date"
                                    variant={"outline"}
                                    className={cn("w-full justify-start text-left font-normal", !date && "text-muted-foreground")}
                                >
                                    <CalendarIcon className="mr-2 h-4 w-4" />
                                    {date?.from ? (
                                        date.to ? (<>{format(date.from, "LLL dd, y")} - {format(date.to, "LLL dd, y")}</>) : (format(date.from, "LLL dd, y"))
                                    ) : (<span>Pick a date range</span>)}
                                </Button>
                                </PopoverTrigger>
                                <PopoverContent className="w-auto p-0" align="start">
                                <Calendar
                                    initialFocus
                                    mode="range"
                                    defaultMonth={date?.from}
                                    selected={date}
                                    onSelect={setDate}
                                    numberOfMonths={2}
                                />
                                </PopoverContent>
                            </Popover>
                        </div>
                        <div className="space-y-2">
                            <Label>Client</Label>
                            <Select value={selectedClient} onValueChange={setSelectedClient}>
                                <SelectTrigger>
                                    <SelectValue placeholder="Select a client..." />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="all">All Clients</SelectItem>
                                    {clients.map(c => <SelectItem key={c.id} value={c.name}>{c.name}</SelectItem>)}
                                </SelectContent>
                            </Select>
                        </div>
                        <div className="space-y-2">
                            <Label>Country</Label>
                             <Select value={selectedCountry} onValueChange={setSelectedCountry}>
                                <SelectTrigger>
                                    <SelectValue placeholder="Select a country..." />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="all">All Countries</SelectItem>
                                    {distinctCountries.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                                </SelectContent>
                            </Select>
                        </div>
                    </div>
                </CardContent>
            </Card>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
                <Card>
                    <CardHeader>
                        <CardTitle className="flex items-center gap-2"><FileSpreadsheet className="h-5 w-5"/> Standard Full Report</CardTitle>
                        <CardDescription>A complete report with all data columns, filtered by the global settings above.</CardDescription>
                    </CardHeader>
                    <CardContent>
                        <Button onClick={handleGenerateStandardReport}>
                            <FileDown className="mr-2 h-4 w-4" />
                            Generate Full Report
                        </Button>
                    </CardContent>
                </Card>

                <Card className="lg:col-span-2">
                    <CardHeader>
                        <CardTitle className="flex items-center gap-2"><Filter className="h-5 w-5"/> Custom Report Builder</CardTitle>
                        <CardDescription>Apply additional filters and select specific columns for a tailored report.</CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-6">
                        <div className="space-y-4 rounded-md border p-4">
                            <h4 className="font-semibold text-sm">Additional Filters</h4>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <div className="space-y-2">
                                    <Label>Status</Label>
                                    <Select value={customStatus} onValueChange={setCustomStatus}>
                                        <SelectTrigger>
                                            <SelectValue placeholder="Select status..." />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="all">All Statuses</SelectItem>
                                            <SelectItem value="Draft">Draft</SelectItem>
                                            <SelectItem value="In Review">In Review</SelectItem>
                                            <SelectItem value="Completed">Completed</SelectItem>
                                            <SelectItem value="Archived">Archived</SelectItem>
                                        </SelectContent>
                                    </Select>
                                </div>
                                <div className="space-y-2">
                                    <Label htmlFor="goods-type">Goods Type</Label>
                                    <Input id="goods-type" placeholder="e.g. Electronics" value={customGoodsType} onChange={(e) => setCustomGoodsType(e.target.value)} />
                                </div>
                            </div>
                        </div>

                        <div className="space-y-2">
                            <Label>Columns to Export</Label>
                             <ScrollArea className="h-48 w-full rounded-md border p-4">
                                <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                                    {allColumns.map(col => (
                                        <div key={col.key} className="flex items-center space-x-2">
                                            <Checkbox
                                                id={`col-${col.key.replace('.', '-')}`}
                                                checked={selectedColumns.includes(col.key)}
                                                onCheckedChange={(checked) => handleColumnSelection(col.key, !!checked)}
                                            />
                                            <label
                                                htmlFor={`col-${col.key.replace('.', '-')}`}
                                                className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70"
                                            >
                                                {col.label}
                                            </label>
                                        </div>
                                    ))}
                                </div>
                            </ScrollArea>
                        </div>
                        
                        <Button onClick={handleGenerateCustomReport}>
                            <FileDown className="mr-2 h-4 w-4" />
                            Generate Custom Report
                        </Button>
                    </CardContent>
                </Card>
            </div>
        </div>
    );
}
