
"use client";

import { useState, useEffect, useMemo } from "react";
import Link from 'next/link';
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Loader2, PlusCircle, UserPlus, Eye } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useToast } from "@/hooks/use-toast";
import { addClientAction, editClientAction } from "@/app/actions";
import type { Client } from "@/lib/types";
import { countries } from "@/lib/countries";

const clientSchema = z.object({
  name: z.string().min(2, "Name must be at least 2 characters."),
  aka: z.string().optional(),
  contactPerson: z.string().min(2, "Contact person must be at least 2 characters."),
  email: z.string().email("Invalid email address."),
  country: z.string().min(2, "Country is required."),
  identificationType: z.enum(['VAT', 'Registration No.'], { required_error: 'ID type is required.' }),
  identificationValue: z.string().min(1, "ID value is required."),
});

type ClientFormValues = z.infer<typeof clientSchema>;

interface AddClientDialogProps {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  onSuccess: (newClient?: Client) => void;
  client?: Client;
  allClients: Client[];
}

export function AddClientDialog({ isOpen, onOpenChange, onSuccess, client, allClients }: AddClientDialogProps) {
  const { toast } = useToast();
  const router = useRouter();
  const [isSaving, setIsSaving] = useState(false);
  const isEditMode = client !== undefined;
  const [suggestions, setSuggestions] = useState<Client[]>([]);

  const form = useForm<ClientFormValues>({
    resolver: zodResolver(clientSchema),
    defaultValues: {
      name: "",
      aka: "",
      contactPerson: "",
      email: "",
      country: "",
      identificationType: "VAT",
      identificationValue: "",
    },
  });

  const clientName = form.watch("name");

  useEffect(() => {
    if (isOpen) {
      if (isEditMode && client) {
        form.reset({
          name: client.name || "",
          aka: client.aka || "",
          contactPerson: client.contactPerson || "",
          email: client.email || "",
          country: client.country || "",
          identificationType: client.identificationType as 'VAT' | 'Registration No.' | undefined,
          identificationValue: client.identificationValue || "",
        });
      } else {
        form.reset({ name: "", aka: "", contactPerson: "", email: "", country: "", identificationType: "VAT", identificationValue: "" });
      }
      setSuggestions([]);
    }
  }, [isOpen, client, isEditMode, form]);

  useEffect(() => {
    if (clientName && !isEditMode) {
        const timer = setTimeout(() => {
            const filtered = allClients.filter(c =>
                c.name.toLowerCase().includes(clientName.toLowerCase())
            );
            setSuggestions(filtered);
        }, 300);
        return () => clearTimeout(timer);
    } else {
        setSuggestions([]);
    }
}, [clientName, allClients, isEditMode]);


  const handleSubmit = async (values: ClientFormValues, shouldNavigate = false) => {
    setIsSaving(true);
    try {
      const clientData = {
        ...values,
        identificationValue: values.identificationValue || null,
      };

      const result = isEditMode
        ? await editClientAction(client!.id, clientData)
        : await addClientAction(clientData);

      if (result.success && result.client) {
        toast({
          title: isEditMode ? "Client Updated" : "Client Added",
          description: `${result.client?.name} has been successfully ${isEditMode ? 'updated' : 'added'}.`,
        });
        onSuccess(result.client);
        onOpenChange(false);
        if (shouldNavigate && !isEditMode) {
          router.push(`/clients/${result.client.id}`);
        }
      } else {
        throw new Error(result.message);
      }
    } catch (error) {
      toast({
        variant: "destructive",
        title: `Failed to ${isEditMode ? 'Update' : 'Add'} Client`,
        description: error instanceof Error ? error.message : "An unexpected error occurred. Please try again.",
      });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg p-0 flex flex-col max-h-[90vh]">
        <DialogHeader className="p-6 pb-4 bg-muted/50 rounded-t-lg shrink-0">
          <DialogTitle className="flex items-center gap-2 text-xl"><UserPlus className="text-primary"/>{isEditMode ? "Edit Client" : "Add New Client"}</DialogTitle>
          <DialogDescription>
            {isEditMode ? "Update the client's details." : "Enter the details for the new client."} Click save when you're done.
          </DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit((data) => handleSubmit(data, false))} className="flex-1 overflow-y-hidden flex flex-col">
            <div className="flex-1 overflow-y-auto px-6">
              <div className="space-y-4 py-2">
                <FormField
                  control={form.control}
                  name="name"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Client Name (Official)</FormLabel>
                      <FormControl>
                        <Input placeholder="e.g. Acme Corporation Global" {...field} autoComplete="off" />
                      </FormControl>
                      <FormMessage />
                      {suggestions.length > 0 && (
                          <div className="border rounded-md mt-2 max-h-40 overflow-y-auto bg-background shadow-md">
                              <p className="p-2 text-xs text-muted-foreground font-semibold">Existing client suggestions:</p>
                              {suggestions.map(s => (
                                  <div key={s.id} className="flex items-center justify-between p-2 hover:bg-muted/50">
                                      <div>
                                        <p className="text-sm font-medium">{s.name}</p>
                                        <p className="text-xs text-muted-foreground">{s.country}</p>
                                      </div>
                                      <Button variant="ghost" size="sm" asChild>
                                        <Link href={`/clients/${s.id}`} target="_blank" onClick={() => onOpenChange(false)}>
                                            <Eye className="mr-2 h-4 w-4"/> View
                                        </Link>
                                      </Button>
                                  </div>
                              ))}
                          </div>
                      )}
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="aka"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Also Known As (AKA)</FormLabel>
                      <FormControl>
                        <Input placeholder="e.g. Acme Corp" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="contactPerson"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Contact Person</FormLabel>
                      <FormControl>
                        <Input placeholder="e.g. John Smith" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="email"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Email</FormLabel>
                      <FormControl>
                        <Input placeholder="e.g. contact@acme.com" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="country"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Country</FormLabel>
                      <Select onValueChange={field.onChange} value={field.value}>
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue placeholder="Select a country" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <ScrollArea className="h-72">
                            {countries.map((country) => (
                              <SelectItem key={country.code} value={country.name}>
                                {country.name}
                              </SelectItem>
                            ))}
                          </ScrollArea>
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                 <div className="grid grid-cols-2 gap-4">
                      <FormField control={form.control} name="identificationType" render={({ field }) => (
                          <FormItem><FormLabel>ID Type</FormLabel>
                          <Select onValueChange={field.onChange} value={field.value}><FormControl><SelectTrigger><SelectValue /></SelectTrigger></FormControl><SelectContent>
                              <SelectItem value="VAT">VAT</SelectItem>
                              <SelectItem value="Registration No.">Registration No.</SelectItem>
                          </SelectContent></Select>
                          <FormMessage /></FormItem>
                      )} />
                      <FormField control={form.control} name="identificationValue" render={({ field }) => (
                          <FormItem><FormLabel>ID Value</FormLabel><FormControl><Input {...field} placeholder="Enter ID number" /></FormControl><FormMessage /></FormItem>
                      )} />
                    </div>
              </div>
            </div>
            <DialogFooter className="p-6 bg-muted/50 border-t rounded-b-lg shrink-0">
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={isSaving}>
                Cancel
              </Button>
              {isEditMode ? (
                 <Button onClick={form.handleSubmit((data) => handleSubmit(data))} disabled={isSaving}>
                    {isSaving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                    Save Changes
                </Button>
              ) : (
                <>
                    <Button type="submit" variant="secondary" disabled={isSaving}>
                        {isSaving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                        Save and Close
                    </Button>
                    <Button type="button" onClick={form.handleSubmit((data) => handleSubmit(data, true))} disabled={isSaving}>
                        {isSaving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                        Save and Upload Docs
                    </Button>
                </>
              )}
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
