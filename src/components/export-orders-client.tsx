

"use client";

import { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import {
  FileText,
  FileSignature,
  Package,
  MoreHorizontal,
  PlusCircle,
  Loader2,
  Sparkles,
  ClipboardCheck,
  FileKey2,
  Check,
  Archive,
  Minus,
  ClipboardList,
  RefreshCcw,
  Eye,
  Pencil,
  Landmark,
  Building,
  ArrowUpDown
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
    Sheet,
    SheetContent,
    SheetDescription,
    SheetHeader,
    SheetTitle,
    SheetFooter,
  } from "@/components/ui/sheet";
import {
    Accordion,
    AccordionContent,
    AccordionItem,
    AccordionTrigger,
  } from "@/components/ui/accordion";
import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Textarea } from "@/components/ui/textarea";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useToast } from "@/hooks/use-toast";
import type {
  Client,
  ExportOrderForList,
  BundleType,
  VersionType,
  GeneratedDocument,
  CompanySettings,
} from "@/lib/types";
import { generateDocumentAction, getReasoningAction, generateProformaInvoicePreviewAction, archiveExportOrderAction } from "@/app/actions";
import { ReasoningForFieldInclusionOutput } from "@/ai/flows/reasoning-for-field-inclusion";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "./ui/tooltip";
import { cn } from "@/lib/utils";

const statusColors: { [key: string]: string } = {
  Draft: "bg-gray-400",
  Quoted: "bg-yellow-500",
  Confirmed: "bg-blue-500",
  "PI Generated": "bg-orange-500",
  "Payment Received": "bg-purple-500",
  "SO Generated": "bg-teal-500",
  "Legal Review": "bg-indigo-500",
  "Goods Prep": "bg-cyan-500",
  "Ready for Shipping": "bg-sky-500",
  "In Transit": "bg-lime-500",
  Shipping: "bg-fuchsia-500",
  Completed: "bg-green-500",
  Archived: "bg-red-500",
};


const docIcons: { [key: string]: React.ReactNode } = {
    'Commercial Invoice': <FileText className="mr-2 h-4 w-4" />,
    'Packing List': <Package className="mr-2 h-4 w-4" />,
    'Certificate of Origin': <FileSignature className="mr-2 h-4 w-4" />,
    'Letter of Credit Form': <Landmark className="mr-2 h-4 w-4" />,
    'Guarantee Letter': <ClipboardCheck className="mr-2 h-4 w-4" />,
    'Proforma Invoice': <FileKey2 className="mr-2 h-4 w-4" />,
};

interface ExportOrdersClientProps {
    orders: ExportOrderForList[];
    clients: Client[];
    settings: CompanySettings;
}

type SortKey = 'orderCode' | 'lastUpdated';
type SortDirection = 'asc' | 'desc';

interface ColumnDef {
    header: string;
    accessor: keyof ExportOrderForList | `data.${string}` | 'archiveReason' | 'clientAka';
    sortKey?: SortKey;
    cell?: (row: ExportOrderForList) => React.ReactNode;
}

export function ExportOrdersClient({ orders, clients, settings }: ExportOrdersClientProps) {
  const { toast } = useToast();
  const [isGenerateDialogOpen, setGenerateDialogOpen] = useState(false);
  const [isPIDialogOpen, setPIDialogOpen] = useState(false);
  const [isSheetOpen, setSheetOpen] = useState(false);
  const [isReasoningDialogOpen, setReasoningDialogOpen] = useState(false);
  const [isArchiveDialogOpen, setArchiveDialogOpen] = useState(false);
  const [isGenerating, setGenerating] = useState(false);
  const [isReasoning, setIsReasoning] = useState(false);
  const [isArchiving, setIsArchiving] = useState(false);
  const [selectedOrder, setSelectedOrder] = useState<ExportOrderForList | null>(null);
  
  // State for generation options
  const [bundleType, setBundleType] = useState<BundleType>("Export");
  const [versionType, setVersionType] = useState<VersionType>("Draft");
  const [headerContent, setHeaderContent] = useState('');
  const [footerContent, setFooterContent] = useState('');
  const [availableFields, setAvailableFields] = useState<string[]>([]);
  const [selectedFields, setSelectedFields] = useState<string[]>([]);
  const [recommendedFields, setRecommendedFields] = useState<string[]>([]);
  const [piNumber, setPiNumber] = useState('');
  const [selectedBankId, setSelectedBankId] = useState('');
  const [archiveReason, setArchiveReason] = useState('');

  const [generatedDocs, setGeneratedDocs] = useState<GeneratedDocument[]>([]);
  const [reasoning, setReasoning] = useState<ReasoningForFieldInclusionOutput | null>(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedClient, setSelectedClient] = useState("all");
  const [selectedCompany, setSelectedCompany] = useState<"all" | "Makka" | "MIG" | "Fibcoglobal">("all");
  const [sortKey, setSortKey] = useState<SortKey>('lastUpdated');
  const [sortDirection, setSortDirection] = useState<SortDirection>('desc');


  const distinctClients = Array.from(new Set(orders.map((c) => c.clientName))).sort();

  const handleGenerateClick = (exportOrder: ExportOrderForList) => {
    setSelectedOrder(exportOrder);
    const allFields = Object.keys(exportOrder.data);
    setAvailableFields(allFields);
    setSelectedFields(allFields); // Select all by default
    
    setHeaderContent(settings.defaultHeader.replace('{CompanyName}', exportOrder.clientName));
    setFooterContent(settings.defaultFooter);

    setGeneratedDocs([]);
    setGenerateDialogOpen(true);
  };
  
  useEffect(() => {
    if (selectedOrder && bundleType) {
        // Fetch recommended fields for a representative document type of the bundle
        const representativeDoc = bundleType === 'Export' ? 'Commercial Invoice' : bundleType === 'LC Payment' ? 'Letter of Credit Form' : 'Packing List';
        getReasoningAction(selectedOrder.id, bundleType, representativeDoc).then(res => {
            setRecommendedFields(res.fieldsToInclude);
            setSelectedFields(res.fieldsToInclude); // auto-select recommended fields
        });
    }
  }, [selectedOrder, bundleType]);

  const handleGenerateSubmit = async () => {
    if (!selectedOrder) return;

    setGenerating(true);
    setGenerateDialogOpen(false);
    setSheetOpen(true);

    try {
      const { success, documents } = await generateDocumentAction(selectedOrder.id, {
        bundleType,
        versionType,
        fieldsToInclude: selectedFields,
        header: headerContent,
        footer: footerContent,
      });
      if (success && documents) {
        setGeneratedDocs(documents);
      } else {
        throw new Error("Could not generate document bundle.");
      }
    } catch (error) {
      toast({
        variant: "destructive",
        title: "Generation Failed",
        description: error instanceof Error ? error.message : "Could not generate the document bundle.",
      });
      setSheetOpen(false);
    } finally {
      setGenerating(false);
    }
  };

  const handleGeneratePIClick = (exportOrder: ExportOrderForList) => {
    setSelectedOrder(exportOrder);
    setPiNumber(`PI-${exportOrder.orderCode}`); // Pre-fill with a suggestion
    setSelectedBankId(exportOrder.data.bankAccountId || '');
    setGeneratedDocs([]);
    setPIDialogOpen(true);
  };

  const handleGeneratePISubmit = async () => {
    if (!selectedOrder || !piNumber || !selectedBankId) {
        toast({ variant: 'destructive', title: 'Missing Information', description: 'Please provide a PI number and select a bank account.' });
        return;
    }

    setGenerating(true);
    setPIDialogOpen(false);
    setSheetOpen(true);
    
    try {
        const result = await generateProformaInvoicePreviewAction(selectedOrder.id, piNumber, selectedBankId);
        if (result.success && result.document) {
          setGeneratedDocs([result.document]);
        } else {
          throw new Error(result.message);
        }
    } catch (error) {
        toast({
            variant: "destructive",
            title: "Generation Failed",
            description: error instanceof Error ? error.message : "Could not generate the Proforma Invoice.",
        });
        setSheetOpen(false);
    } finally {
        setGenerating(false);
        setPiNumber('');
        setSelectedBankId('');
    }
  };

  const handleReasoningClick = async (docType: string) => {
      if (!selectedOrder) return;
      setIsReasoning(true);
      setReasoningDialogOpen(true);
      try {
        const res = await getReasoningAction(selectedOrder.id, bundleType, docType);
        setReasoning(res);
      } catch (error) {
        setReasoning({fieldsToInclude: [], reasoning: "Failed to load AI reasoning."});
      } finally {
        setIsReasoning(false);
      }
  }

  const handleArchiveClick = (exportOrder: ExportOrderForList) => {
    setSelectedOrder(exportOrder);
    setArchiveReason('');
    setArchiveDialogOpen(true);
  };

  const handleArchiveSubmit = async () => {
    if (!selectedOrder || !archiveReason) {
        toast({ variant: 'destructive', title: 'Reason is required' });
        return;
    }
    setIsArchiving(true);
    const result = await archiveExportOrderAction(selectedOrder.id, archiveReason);
    if (result.success) {
        toast({ title: 'Order Archived', description: `Export order ${selectedOrder.orderCode} has been archived.` });
        setArchiveDialogOpen(false);
    } else {
        toast({ variant: 'destructive', title: 'Archive Failed', description: result.message });
    }
    setIsArchiving(false);
  };
  
  const handleFieldSelection = (field: string, isChecked: boolean) => {
    setSelectedFields(prev => isChecked ? [...prev, field] : prev.filter(f => f !== field));
  }

  const handleSort = (key: SortKey) => {
    if (sortKey === key) {
        setSortDirection(prev => prev === 'asc' ? 'desc' : 'asc');
    } else {
        setSortKey(key);
        setSortDirection('asc');
    }
  };

  const Watermark = ({ text }: { text: string }) => (
    <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
        <p className="text-8xl font-bold text-foreground/10 rotate-[-45deg] select-none opacity-50">
            {text}
        </p>
    </div>
  );
  
  const sortedAndFilteredOrders = useMemo(() => {
    const filtered = orders.filter(c => {
        const searchTermMatch = searchTerm === "" || c.orderCode.toLowerCase().includes(searchTerm.toLowerCase());
        const clientMatch = selectedClient === 'all' || c.clientName === selectedClient;
        const companyMatch = selectedCompany === 'all' || c.company === selectedCompany;
        return searchTermMatch && clientMatch && companyMatch;
    });

    return filtered.sort((a, b) => {
        const valA = a[sortKey];
        const valB = b[sortKey];

        if (valA < valB) {
            return sortDirection === 'asc' ? -1 : 1;
        }
        if (valA > valB) {
            return sortDirection === 'asc' ? 1 : -1;
        }
        return 0;
    });
  }, [orders, searchTerm, selectedClient, selectedCompany, sortKey, sortDirection]);

  const allNonArchivedOrders = sortedAndFilteredOrders.filter(c => c.status !== 'Archived');
  const ongoingOrders = sortedAndFilteredOrders.filter(c => !['Completed', 'Archived'].includes(c.status));
  const closedOrders = sortedAndFilteredOrders.filter(c => c.status === 'Completed');
  const archivedOrders = sortedAndFilteredOrders.filter(c => c.status === 'Archived');

  const baseColumns: ColumnDef[] = [
    { header: "Order Code", accessor: "orderCode", sortKey: "orderCode" },
    { header: "Company", accessor: "company", cell: (c) => <Badge variant={c.company === 'Makka' ? 'default' : 'secondary'}>{c.company}</Badge>},
    { header: "Client", accessor: "clientName" },
    { header: "AKA", accessor: "clientAka" },
    { header: "Goods", accessor: "goodsType" },
    { header: "Value", accessor: 'data.totalAmount', cell: (c) => parseFloat(c.data.totalAmount) > 0 ? `${c.data.currency} ${c.data.totalAmount}` : '-' },
    { header: "PI", accessor: 'generatedDocuments', cell: (c) => c.generatedDocuments?.some(d => d.docType === 'Proforma Invoice') ? <Check className="h-5 w-5 text-green-500 mx-auto" /> : <Minus className="h-5 w-5 text-accent mx-auto" /> },
    { header: "Last Updated", accessor: "lastUpdated", sortKey: "lastUpdated" },
    { header: "Status", accessor: 'status', cell: (c) => <Badge variant="outline" className="flex items-center w-fit"><span className={`h-2 w-2 rounded-full mr-2 ${statusColors[c.status]}`}></span>{c.status}</Badge> }
  ];

  const archivedColumns: ColumnDef[] = [
    { header: "Order Code", accessor: "orderCode", sortKey: "orderCode" },
    { header: "Company", accessor: "company", cell: (c) => <Badge variant={c.company === 'Makka' ? 'default' : 'secondary'}>{c.company}</Badge>},
    { header: "Client", accessor: "clientName" },
    { header: "Reason", accessor: "archiveReason" },
    { header: "Status", accessor: 'status', cell: (c) => <Badge variant="destructive" className="flex items-center w-fit"><span className={`h-2 w-2 rounded-full mr-2 ${statusColors[c.status]}`}></span>{c.status}</Badge> }
  ];
  
  const SortableHeader = ({ col }: { col: ColumnDef }) => (
    <TableHead>
        {col.sortKey ? (
            <Button variant="ghost" onClick={() => handleSort(col.sortKey!)} className="-ml-4">
                {col.header}
                <ArrowUpDown className={cn("ml-2 h-4 w-4", sortKey !== col.sortKey && "text-muted-foreground")} />
            </Button>
        ) : (
            col.header
        )}
    </TableHead>
  );

  const renderTable = (ordersToRender: ExportOrderForList[], columns: ColumnDef[]) => (
    <TooltipProvider>
    <Table>
      <TableHeader>
        <TableRow className="bg-muted/50 hover:bg-muted/50">
          {columns.map(col => <SortableHeader key={col.header} col={col} />)}
          <TableHead className='text-right'>Actions</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {ordersToRender.length > 0 ? ordersToRender.map((c) => {
          const isWorkflowActive = ['SO Generated', 'Legal Review', 'Goods Prep', 'Ready for Shipping', 'In Transit', 'Shipping', 'Completed'].includes(c.status);
          return (
            <TableRow key={c.id} className={c.status === 'Archived' ? 'bg-red-500/10' : ''}>
              {columns.map(col => (
                  <TableCell key={`${c.id}-${col.header}`} className="font-medium">
                      {col.cell ? col.cell(c) : (
                          (c as any)[col.accessor] || 
                          (col.accessor.startsWith('data.') ? c.data[col.accessor.split('.')[1]] : '')
                      )}
                  </TableCell>
              ))}
              <TableCell className="text-right">
                  <div className="flex items-center justify-end gap-2">
                      <Tooltip>
                          <TooltipTrigger asChild>
                              <Button variant="outline" size="icon" asChild>
                                  <Link href={`/export-orders/${c.id}?tab=details`}><Eye className="h-4 w-4" /></Link>
                              </Button>
                          </TooltipTrigger>
                          <TooltipContent><p>View Details</p></TooltipContent>
                      </Tooltip>
                      <Tooltip>
                          <TooltipTrigger asChild>
                            <Button variant="outline" size="icon" disabled={!isWorkflowActive}>
                                <Link href={`/export-orders/${c.id}?tab=workflow`}><ClipboardList className="h-4 w-4" /></Link>
                            </Button>
                          </TooltipTrigger>
                          <TooltipContent><p>{isWorkflowActive ? "Go to Workflow" : "Workflow locked until SO is generated"}</p></TooltipContent>
                      </Tooltip>
                      <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                              <Button aria-haspopup="true" size="icon" variant="ghost">
                                  <MoreHorizontal className="h-4 w-4" />
                                  <span className="sr-only">More actions</span>
                              </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                              <DropdownMenuLabel>More Actions</DropdownMenuLabel>
                              <DropdownMenuItem asChild>
                                <Link href={`/export-orders/${c.id}?tab=documents`}><FileText className="mr-2 h-4 w-4" />Documents Center</Link>
                              </DropdownMenuItem>
                              <DropdownMenuItem onClick={() => handleGeneratePIClick(c)}>
                                  <FileKey2 className="mr-2 h-4 w-4" />
                                  Generate Proforma Invoice
                              </DropdownMenuItem>
                              <DropdownMenuItem onClick={() => handleGenerateClick(c)} disabled={!isWorkflowActive}>
                                  <Package className="mr-2 h-4 w-4" />
                                  Generate Document Bundle
                              </DropdownMenuItem>
                              {c.status !== 'Archived' && <>
                                  <DropdownMenuSeparator />
                                  <DropdownMenuItem className="text-destructive focus:text-destructive" onClick={() => handleArchiveClick(c)}>
                                  <Archive className="mr-2 h-4 w-4" />
                                  Archive
                                  </DropdownMenuItem>
                              </>}
                          </DropdownMenuContent>
                      </DropdownMenu>
                  </div>
              </TableCell>
            </TableRow>
          )
        }) : (
          <TableRow>
              <TableCell colSpan={columns.length + 1} className="h-24 text-center">No orders found.</TableCell>
          </TableRow>
        )}
      </TableBody>
    </Table>
    </TooltipProvider>
  );

  return (
    <>
      <div className="flex items-center justify-between space-y-2">
        <h2 className="text-3xl font-bold tracking-tight font-headline">
          Export Orders
        </h2>
      </div>

      <div className="flex flex-col md:flex-row items-center justify-between gap-2 my-4">
        <Input
            placeholder="Filter by order code..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full md:max-w-sm"
        />
        <div className="flex w-full md:w-auto items-center gap-2">
            <Select value={selectedCompany} onValueChange={(v) => setSelectedCompany(v as any)}>
                <SelectTrigger className="w-full md:w-[180px]">
                    <SelectValue placeholder="Filter by company" />
                </SelectTrigger>
                <SelectContent>
                    <SelectItem value="all">All Companies</SelectItem>
                    <SelectItem value="Makka">Makka</SelectItem>
                    <SelectItem value="MIG">MIG</SelectItem>
                    <SelectItem value="Fibcoglobal">Fibcoglobal</SelectItem>
                </SelectContent>
            </Select>
            <Select value={selectedClient} onValueChange={setSelectedClient}>
                <SelectTrigger className="w-full md:w-[280px]">
                    <SelectValue placeholder="Filter by client" />
                </SelectTrigger>
                <SelectContent>
                    <SelectItem value="all">All Clients</SelectItem>
                    {distinctClients.map(client => (
                        <SelectItem key={client} value={client}>{client}</SelectItem>
                    ))}
                </SelectContent>
            </Select>
        </div>
      </div>

      <Tabs defaultValue="all">
          <TabsList className="grid w-full grid-cols-4 md:w-[500px]">
            <TabsTrigger value="all">All</TabsTrigger>
            <TabsTrigger value="ongoing">Ongoing</TabsTrigger>
            <TabsTrigger value="closed">Closed</TabsTrigger>
            <TabsTrigger value="archived">Archived</TabsTrigger>
          </TabsList>
          <TabsContent value="all">
              <Card>
                <CardContent className="p-0">{renderTable(allNonArchivedOrders, baseColumns)}</CardContent>
              </Card>
          </TabsContent>
          <TabsContent value="ongoing">
             <Card>
                <CardContent className="p-0">{renderTable(ongoingOrders, baseColumns)}</CardContent>
              </Card>
          </TabsContent>
          <TabsContent value="closed">
             <Card>
                <CardContent className="p-0">{renderTable(closedOrders, baseColumns)}</CardContent>
              </Card>
          </TabsContent>
          <TabsContent value="archived">
             <Card>
                <CardContent className="p-0">{renderTable(archivedOrders, archivedColumns)}</CardContent>
              </Card>
          </TabsContent>
      </Tabs>
      

      <Dialog
        open={isGenerateDialogOpen}
        onOpenChange={setGenerateDialogOpen}
      >
        <DialogContent className="sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>Generate Document Bundle</DialogTitle>
            <DialogDescription>
              Customize and generate documents for order{" "}
              <strong>{selectedOrder?.orderCode}</strong>.
            </DialogDescription>
          </DialogHeader>
          <ScrollArea className="max-h-[60vh] -mr-6 pr-6">
            <div className="space-y-6 py-4">
              <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="bundle-type">Bundle Type</Label>
                    <Select
                      value={bundleType}
                      onValueChange={(v) => setBundleType(v as BundleType)}
                    >
                      <SelectTrigger id="bundle-type" className="mt-2">
                        <SelectValue placeholder="Select a bundle type" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="Export">Export</SelectItem>
                        <SelectItem value="LC Payment">LC Payment</SelectItem>
                        <SelectItem value="Clearance">Clearance</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label htmlFor="version-type">Version</Label>
                    <Select
                      value={versionType}
                      onValueChange={(v) => setVersionType(v as VersionType)}
                    >
                      <SelectTrigger id="version-type" className="mt-2">
                        <SelectValue placeholder="Select a version" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="Draft">Draft</SelectItem>
                        <SelectItem value="Final">Final</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
              </div>
              <div className="space-y-2">
                <div className="flex justify-between items-center">
                  <h4 className="font-semibold text-sm">Document Fields</h4>
                  <p className="text-xs text-muted-foreground"><span className="text-primary">*</span> = AI Recommended</p>
                </div>
                  <p className="text-sm text-muted-foreground">Select the fields to include in the generated documents. Recommended fields are pre-selected.</p>
                  <Card className="mt-2">
                      <CardContent className="p-4 max-h-48 overflow-y-auto">
                          <div className="grid grid-cols-2 gap-4">
                              {availableFields.map(field => (
                                  <div key={field} className="flex items-center space-x-2">
                                      <Checkbox 
                                          id={`field-${field}`} 
                                          checked={selectedFields.includes(field)}
                                          onCheckedChange={(checked) => handleFieldSelection(field, !!checked)}
                                      />
                                      <label
                                          htmlFor={`field-${field}`}
                                          className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70"
                                      >
                                          {field} {recommendedFields.includes(field) && <span className="text-primary">*</span>}
                                      </label>
                                  </div>
                              ))}
                          </div>
                      </CardContent>
                  </Card>
              </div>
              <div className="space-y-2">
                  <Label htmlFor="header">Custom Header</Label>
                  <Textarea id="header" value={headerContent} onChange={e => setHeaderContent(e.target.value)} placeholder="e.g., Company Name & Logo" />
              </div>
              <div className="space-y-2">
                  <Label htmlFor="footer">Custom Footer</Label>
                  <Textarea id="footer" value={footerContent} onChange={e => setFooterContent(e.target.value)} placeholder="e.g., Confidentiality Notice or Contact Info" />
              </div>
            </div>
          </ScrollArea>
          <DialogFooter className="pt-4 border-t">
            <Button variant="outline" onClick={() => setGenerateDialogOpen(false)}>Cancel</Button>
            <Button onClick={handleGenerateSubmit}>
                {isGenerating && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Generate
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      
      <Sheet open={isSheetOpen} onOpenChange={setSheetOpen}>
        <SheetContent className="sm:max-w-3xl w-full p-0">
          <SheetHeader className="p-6">
            <SheetTitle className="font-headline flex items-center">
                Generated Document(s): {selectedOrder?.orderCode}
            </SheetTitle>
            <SheetDescription>
              Review, edit, and finalize documents. The generated documents have been saved to the order's history.
            </SheetDescription>
          </SheetHeader>
          <ScrollArea className="h-[calc(100%-150px)]">
            <div className="px-6 pb-6">
            {isGenerating ? (
                <div className="flex items-center justify-center h-96">
                    <Loader2 className="h-8 w-8 animate-spin text-primary" />
                    <p className="ml-4 text-lg">Generating documents...</p>
                </div>
            ) : (
                <Accordion type="single" collapsible className="w-full" defaultValue="item-0">
                    {generatedDocs.map((doc, index) => (
                    <AccordionItem value={`item-${index}`} key={doc.fileName}>
                        <AccordionTrigger className="font-semibold hover:no-underline">
                            <div className="flex items-center">
                                {docIcons[doc.docType] || <FileText className="h-4 w-4 mr-2" />}
                                {doc.docType}
                            </div>
                        </AccordionTrigger>
                        <AccordionContent>
                            <div className="flex justify-between items-center mb-4 p-2 bg-secondary rounded-lg">
                                <p className="text-xs text-muted-foreground font-mono">{doc.fileName}</p>
                                <div className="flex items-center gap-2">
                                <Button variant="outline" size="sm" onClick={() => handleReasoningClick(doc.docType)}>
                                    <Sparkles className="h-4 w-4 mr-2"/>
                                    AI Assist
                                </Button>
                                    <Button variant="outline" size="sm">Edit</Button>
                                    <Button variant="default" size="sm">Finalize</Button>
                                </div>
                            </div>
                            <div className="relative p-8 border rounded-lg bg-white dark:bg-gray-800 shadow-inner overflow-hidden min-h-[400px]">
                               {versionType === 'Draft' && <Watermark text="DRAFT" />}
                               {versionType === 'Final' && doc.docType !== 'Proforma Invoice' && <Watermark text="FINAL" />}
                               <div className="prose prose-sm dark:prose-invert max-w-none" dangerouslySetInnerHTML={{ __html: doc.content }}/>
                            </div>
                        </AccordionContent>
                    </AccordionItem>
                    ))}
                </Accordion>
            )}
            </div>
          </ScrollArea>
           <SheetFooter className="p-6 border-t">
            <Button onClick={() => setSheetOpen(false)}>Close</Button>
          </SheetFooter>
        </SheetContent>
      </Sheet>

      <AlertDialog open={isReasoningDialogOpen} onOpenChange={setReasoningDialogOpen}>
        <AlertDialogContent>
            <AlertDialogHeader>
            <AlertDialogTitle className="font-headline flex items-center">
                <Sparkles className="h-5 w-5 mr-2 text-primary" />
                AI-Powered Field Reasoning
            </AlertDialogTitle>
            <AlertDialogDescription>
                AI analysis on which fields are recommended for this document type and export order.
            </AlertDialogDescription>
            </AlertDialogHeader>
            <ScrollArea className="max-h-[60vh] -mr-2 pr-2">
              {isReasoning ? (
                  <div className="flex items-center justify-center h-40">
                      <Loader2 className="h-6 w-6 animate-spin text-primary" />
                  </div>
              ) : (
                  reasoning && (
                  <div>
                      <h4 className="font-semibold mb-2">Reasoning:</h4>
                      <p className="text-sm p-3 bg-muted rounded-md">{reasoning.reasoning}</p>
                      <h4 className="font-semibold mt-4 mb-2">Fields to Include:</h4>
                      <div className="flex flex-wrap gap-2">
                          {reasoning.fieldsToInclude.map(field => (
                              <Badge key={field} variant="secondary">{field}</Badge>
                          ))}
                      </div>
                  </div>
                  )
              )}
            </ScrollArea>
            <AlertDialogFooter>
            <AlertDialogAction onClick={() => setReasoningDialogOpen(false)}>Got it</AlertDialogAction>
            </AlertDialogFooter>
        </AlertDialogContent>
    </AlertDialog>

    <Dialog open={isPIDialogOpen} onOpenChange={setPIDialogOpen}>
        <DialogContent>
            <DialogHeader>
                <DialogTitle>Generate Proforma Invoice</DialogTitle>
                <DialogDescription>
                    Enter the Proforma Invoice number for order <strong>{selectedOrder?.orderCode}</strong>.
                </DialogDescription>
            </DialogHeader>
            <div className="py-4 space-y-4">
                <div className="space-y-2">
                    <Label htmlFor="pi-number">Proforma Invoice Number</Label>
                    <Input 
                        id="pi-number" 
                        value={piNumber} 
                        onChange={(e) => setPiNumber(e.target.value)}
                        placeholder="e.g. PI-2024-001" 
                    />
                </div>
                <div className="space-y-2">
                    <Label htmlFor="bankAccount">Bank Account (Mandatory)</Label>
                        <Select value={selectedBankId} onValueChange={setSelectedBankId}>
                        <SelectTrigger id="bankAccount">
                            <SelectValue placeholder="Select a bank account..." />
                        </SelectTrigger>
                        <SelectContent>
                            {settings.bankAccounts.map(account => (
                                <SelectItem key={account.id} value={account.id}>
                                    <Landmark className="inline-block mr-2 h-4 w-4" /> {account.bankName} ({account.currency})
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                </div>
            </div>
            <DialogFooter>
                <Button variant="outline" onClick={() => setPIDialogOpen(false)}>Cancel</Button>
                <Button onClick={handleGeneratePISubmit} disabled={isGenerating || !piNumber || !selectedBankId}>
                    {isGenerating && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                    Generate PI
                </Button>
            </DialogFooter>
        </DialogContent>
    </Dialog>

    <Dialog open={isArchiveDialogOpen} onOpenChange={setArchiveDialogOpen}>
        <DialogContent>
            <DialogHeader>
                <DialogTitle>Archive Order</DialogTitle>
                <DialogDescription>
                    You are about to archive order <strong>{selectedOrder?.orderCode}</strong>. This is for cancelled or erroneous orders. Please provide a reason.
                </DialogDescription>
            </DialogHeader>
            <div className="py-4 space-y-2">
                <Label htmlFor="archive-reason">Reason for Archiving (Required)</Label>
                <Textarea 
                    id="archive-reason" 
                    value={archiveReason} 
                    onChange={(e) => setArchiveReason(e.target.value)}
                    placeholder="e.g. Order cancelled by client."
                />
            </div>
            <DialogFooter>
                <Button variant="outline" onClick={() => setArchiveDialogOpen(false)}>Cancel</Button>
                <Button variant="destructive" onClick={handleArchiveSubmit} disabled={isArchiving || !archiveReason}>
                    {isArchiving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                    Confirm Archive
                </Button>
            </DialogFooter>
        </DialogContent>
    </Dialog>
    </>
  );
}
