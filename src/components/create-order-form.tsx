
"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { motion } from "framer-motion";
import { Loader2, Save, Building, Layers, Send, Replace, CheckCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { addExportOrderAction } from "@/app/actions";
import type { Client, NewExportOrderData, CompanySettings } from "@/lib/types";
import { AddClientDialog } from "./add-client-dialog";
import { Card, CardContent, CardFooter, CardHeader, CardTitle, CardDescription } from "./ui/card";
import { countries } from "@/lib/countries";
import { ScrollArea } from "./ui/scroll-area";
import { MigLogo } from "./icons/MigLogo";
import { MakkaLogo } from "./icons/MakkaLogo";
import { FibcoLogo } from "./icons/FibcoLogo";
import { Separator } from "./ui/separator";

const formSchema = z.object({
    company: z.enum(["Makka", "MIG", "Fibcoglobal"], { required_error: "Company is required." }),
    exportType: z.enum(["EGY Origin", "Non-EGY Origin", "Mixed (EGY & Non-EGY)", "Direct Sale"], { required_error: "Export Type is required." }),
    clientId: z.string({ required_error: "Client is required." }).min(1, "Client is required."),
    destinationCountry: z.string().min(2, "Destination is required."),
    goodsType: z.string().min(1, "Goods type is required."),
});

type ExpoOrderFormValues = z.infer<typeof formSchema>;

interface CreateOrderFormProps {
  clients: Client[];
  settings: CompanySettings;
}

export function CreateOrderForm({ clients, settings }: CreateOrderFormProps) {
  const { toast } = useToast();
  const router = useRouter();
  const [isSaving, setIsSaving] = useState(false);
  const [isAddClientOpen, setAddClientOpen] = useState(false);
  const [clientList, setClientList] = useState<Client[]>(clients);

  const form = useForm<ExpoOrderFormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      company: undefined,
      exportType: undefined,
      clientId: "",
      destinationCountry: "",
      goodsType: "",
    },
  });

  const watchedClientId = form.watch("clientId");
  const watchedExportType = form.watch("exportType");

  useEffect(() => {
    if (watchedExportType === 'Direct Sale') {
        form.setValue('company', 'Fibcoglobal', { shouldValidate: true });
    }
  }, [watchedExportType, form]);

  useEffect(() => {
    if (watchedClientId) {
      const selectedClient = clientList.find(c => c.id === watchedClientId);
      if (selectedClient) {
        form.setValue("destinationCountry", selectedClient.country, { shouldValidate: true });
      }
    }
  }, [watchedClientId, clientList, form]);


  const onSubmit = async (values: ExpoOrderFormValues) => {
    setIsSaving(true);
    try {
        const orderPayload: NewExportOrderData = {
          ...values,
          items: [], // Initialize with empty items
          bankAccountId: settings.bankAccounts[0]?.id || '',
          deliveryMethod: settings.deliveryMethods[0] || '',
          deliveryTerm: settings.deliveryTerms[0] || '',
          paymentTerm: settings.paymentTerms[0] || '',
          currency: settings.currencies[0] || 'USD',
          portOfLoading: '',
          portOfDischarge: '',
        };

        const result = await addExportOrderAction(orderPayload);
        if (result.success && result.order) {
            toast({
                description: (
                    <div className="flex items-center gap-3">
                        <motion.div
                            initial={{ scale: 0, rotate: -90 }}
                            animate={{ scale: 1, rotate: 0 }}
                            transition={{ type: "spring", stiffness: 400, damping: 15 }}
                        >
                            <CheckCircle className="h-8 w-8 text-green-500" />
                        </motion.div>
                        <div>
                            <p className="font-semibold">EXPO Order Created</p>
                            <p className="text-sm text-muted-foreground">
                                Order {result.order?.orderCode} is ready for quotation.
                            </p>
                        </div>
                    </div>
                )
            });
            router.push(`/export-orders/${result.order.id}?tab=quotation`);
        } else {
            throw new Error(result.message);
        }
    } catch (error) {
      toast({
        variant: "destructive",
        title: "Failed to Create Order",
        description: error instanceof Error ? error.message : "An unexpected error occurred.",
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleClientSuccess = (newClient?: Client) => {
    if (newClient) {
      setClientList(prev => [...prev, newClient]);
      form.setValue('clientId', newClient.id, { shouldValidate: true });
    }
  }

  return (
    <>
      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
            <Card>
                <CardHeader>
                    <CardTitle>New Export Order</CardTitle>
                    <CardDescription>Fill out the details below to create a new order. Start with the core details, then provide specifics.</CardDescription>
                </CardHeader>
                <CardContent className="space-y-6">
                    <div className="space-y-1">
                        <h3 className="text-lg font-medium">Step 1: Core Details</h3>
                        <p className="text-sm text-muted-foreground">Select the shipper, export type, and the client for this export order.</p>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                        <FormField
                            control={form.control}
                            name="company"
                            render={({ field }) => (
                                <FormItem>
                                    <FormLabel>Shipper / Supplier</FormLabel>
                                    <Select onValueChange={field.onChange} value={field.value} disabled={watchedExportType === 'Direct Sale'}>
                                        <FormControl>
                                            <SelectTrigger>
                                                <SelectValue placeholder="Select a company..." />
                                            </SelectTrigger>
                                        </FormControl>
                                        <SelectContent>
                                            <SelectItem value="Makka">
                                                <div className="flex items-center gap-2"> <MakkaLogo className="h-4"/> Makka</div>
                                            </SelectItem>
                                            <SelectItem value="MIG">
                                                <div className="flex items-center gap-2"><MigLogo className="h-4"/> MIG</div>
                                            </SelectItem>
                                            <SelectItem value="Fibcoglobal">
                                                <div className="flex items-center gap-2"><FibcoLogo className="h-4" /> Fibco</div>
                                            </SelectItem>
                                        </SelectContent>
                                    </Select>
                                    <FormMessage />
                                </FormItem>
                            )}
                        />
                        <FormField
                            control={form.control}
                            name="exportType"
                            render={({ field }) => (
                                <FormItem>
                                    <FormLabel>Export Type</FormLabel>
                                    <Select onValueChange={field.onChange} value={field.value}>
                                        <FormControl>
                                            <SelectTrigger>
                                                <SelectValue placeholder="Select export type..." />
                                            </SelectTrigger>
                                        </FormControl>
                                        <SelectContent>
                                            <SelectItem value="EGY Origin">
                                                <div className="flex items-center gap-2"><Building className="h-4 w-4" /> Egyptian Origin</div>
                                            </SelectItem>
                                            <SelectItem value="Non-EGY Origin">
                                                <div className="flex items-center gap-2"><Replace className="h-4 w-4" /> Non-Egyptian Origin (Re-export)</div>
                                            </SelectItem>
                                            <SelectItem value="Mixed (EGY & Non-EGY)">
                                                <div className="flex items-center gap-2"><Layers className="h-4 w-4" /> Mixed (EGY & Non-EGY)</div>
                                            </SelectItem>
                                            <SelectItem value="Direct Sale">
                                                <div className="flex items-center gap-2"><Send className="h-4 w-4" /> Direct Sale</div>
                                            </SelectItem>
                                        </SelectContent>
                                    </Select>
                                    <FormMessage />
                                </FormItem>
                            )}
                        />
                        <FormField control={form.control} name="clientId" render={({ field }) => (
                            <FormItem>
                            <FormLabel>Client</FormLabel>
                                <div className="flex items-center gap-2">
                                <Select onValueChange={field.onChange} value={field.value || ''}>
                                    <FormControl>
                                    <SelectTrigger><SelectValue placeholder="Select a client" /></SelectTrigger>
                                    </FormControl>
                                    <SelectContent>
                                    {clientList.map(client => (
                                        <SelectItem key={client.id} value={client.id}>{client.name}</SelectItem>
                                    ))}
                                    </SelectContent>
                                </Select>
                                <Button type="button" variant="outline" onClick={() => setAddClientOpen(true)}>New Client</Button>
                                </div>
                            <FormMessage />
                            </FormItem>
                        )} />
                    </div>

                    <Separator className="my-8" />
                    
                    <div className="space-y-1">
                        <h3 className="text-lg font-medium">Step 2: Order Details</h3>
                        <p className="text-sm text-muted-foreground">Provide specific details for the order.</p>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <FormField control={form.control} name="destinationCountry" render={({ field }) => (
                                <FormItem>
                                    <FormLabel>Destination Country</FormLabel>
                                    <Select onValueChange={field.onChange} value={field.value}>
                                        <FormControl><SelectTrigger><SelectValue placeholder="Select a country" /></SelectTrigger></FormControl>
                                        <SelectContent>
                                            <ScrollArea className="h-72">{countries.map((country) => (<SelectItem key={country.code} value={country.name}>{country.name}</SelectItem>))}</ScrollArea>
                                        </SelectContent>
                                    </Select>
                                    <FormMessage />
                                </FormItem>
                        )} />
                        <FormField control={form.control} name="goodsType" render={({ field }) => (
                            <FormItem> <FormLabel>Type of Goods</FormLabel> <FormControl>
                            <Input placeholder="e.g. Electronics" {...field} />
                            </FormControl> <FormMessage /> </FormItem>
                        )} />
                    </div>
                </CardContent>
                <CardFooter className="flex justify-end bg-muted/50 p-4 border-t rounded-b-lg">
                    <Button type="submit" disabled={isSaving} size="lg">
                        {isSaving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
                        Create Order and Proceed to Quotation
                    </Button>
                </CardFooter>
            </Card>
        </form>
      </Form>
      <AddClientDialog 
          isOpen={isAddClientOpen} 
          onOpenChange={setAddClientOpen}
          onSuccess={handleClientSuccess}
          allClients={clientList}
      />
    </>
  );
}
