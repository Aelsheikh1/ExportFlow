
"use client";

import { useState, useRef, useTransition } from 'react';
import Link from 'next/link';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { AddClientDialog } from './add-client-dialog';
import { uploadClientDocumentAction } from '@/app/actions';
import { useToast } from "@/hooks/use-toast";
import type { Client } from "@/lib/types";
import { ChevronLeft, File as FileIcon, Upload, Loader2, FileText, FileBadge, FileKey2, Pencil, User, Mail, Globe, Download, Building2 } from 'lucide-react';

interface ClientDetailsProps {
    client: Client;
}

const docIcons: { [key: string]: React.ReactNode } = {
    'CR': <FileText className="h-5 w-5 text-muted-foreground" />,
    'VAT': <FileBadge className="h-5 w-5 text-muted-foreground" />,
    'Other': <FileKey2 className="h-5 w-5 text-muted-foreground" />,
};

function SubmitButton({ isPending }: { isPending: boolean }) {
    return (
        <Button type="submit" disabled={isPending} className="w-full sm:w-auto">
            {isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Upload className="mr-2 h-4 w-4" />}
            Upload Document
        </Button>
    )
}

export function ClientDetails({ client }: ClientDetailsProps) {
    const { toast } = useToast();
    const formRef = useRef<HTMLFormElement>(null);
    const [isEditDialogOpen, setEditDialogOpen] = useState(false);
    const [isPending, startTransition] = useTransition();

    const handleFormSubmit = (event: React.FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        const formData = new FormData(event.currentTarget);
        const file = formData.get('file') as File;
        
        if (!file || file.size === 0) {
            toast({
                variant: "destructive",
                title: "No file selected",
                description: "Please select a file to upload.",
            });
            return;
        }

        startTransition(async () => {
            const result = await uploadClientDocumentAction(formData);
            if (result.success) {
                toast({
                    title: "Document Uploaded",
                    description: `Successfully uploaded ${result.document?.name}.`,
                });
                formRef.current?.reset();
            } else {
                toast({
                    variant: "destructive",
                    title: "Upload Failed",
                    description: result.message || "An unexpected error occurred.",
                });
            }
        });
    }

    return (
        <div className="space-y-6">
            <div>
                <Button variant="ghost" asChild className="-ml-4">
                    <Link href="/clients">
                        <ChevronLeft className="mr-2 h-4 w-4" />
                        Back to Clients
                    </Link>
                </Button>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <div className="lg:col-span-1 space-y-6">
                    <Card>
                        <CardHeader>
                            <CardTitle>{client.name}</CardTitle>
                            <CardDescription>Client Details</CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-4">
                            {client.aka && (
                                <div className="text-sm space-y-1">
                                    <p className="font-semibold text-muted-foreground flex items-center gap-2"><Building2 className="h-4 w-4" />Also Known As</p>
                                    <p className="pl-6">{client.aka}</p>
                                </div>
                            )}
                            <div className="text-sm space-y-1">
                                <p className="font-semibold text-muted-foreground flex items-center gap-2"><User className="h-4 w-4" />Contact Person</p>
                                <p className="pl-6">{client.contactPerson}</p>
                            </div>
                            <div className="text-sm space-y-1">
                                <p className="font-semibold text-muted-foreground flex items-center gap-2"><Mail className="h-4 w-4" />Email Address</p>
                                <p className="pl-6">{client.email}</p>
                            </div>
                            <div className="text-sm space-y-1">
                                <p className="font-semibold text-muted-foreground flex items-center gap-2"><Globe className="h-4 w-4" />Country</p>
                                <p className="pl-6">{client.country}</p>
                            </div>
                        </CardContent>
                        <CardFooter>
                            <Button variant="outline" onClick={() => setEditDialogOpen(true)}>
                                <Pencil className="mr-2 h-4 w-4" />
                                Edit Details
                            </Button>
                        </CardFooter>
                    </Card>

                    <Card>
                        <CardHeader>
                            <CardTitle>Upload New Document</CardTitle>
                            <CardDescription>Upload CR, VAT, or other official documents.</CardDescription>
                        </CardHeader>
                        <CardContent>
                             <form ref={formRef} onSubmit={handleFormSubmit} className="space-y-4">
                                <input type="hidden" name="clientId" value={client.id} />
                                <div className="space-y-2">
                                    <Label htmlFor="docType">Document Type</Label>
                                     <Select name="docType" required defaultValue="Other">
                                        <SelectTrigger id="docType">
                                            <SelectValue placeholder="Select type..." />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="CR">Commercial Registration (CR)</SelectItem>
                                            <SelectItem value="VAT">VAT Certificate</SelectItem>
                                            <SelectItem value="Other">Other</SelectItem>
                                        </SelectContent>
                                    </Select>
                                </div>
                                <div className="space-y-2">
                                    <Label htmlFor="file">File</Label>
                                    <Input id="file" name="file" type="file" required />
                                </div>
                                <SubmitButton isPending={isPending} />
                            </form>
                        </CardContent>
                    </Card>
                </div>

                <div className="lg:col-span-2">
                    <Card>
                        <CardHeader>
                            <CardTitle>Client Documents</CardTitle>
                            <CardDescription>
                                All documents associated with {client.name}.
                            </CardDescription>
                        </CardHeader>
                        <CardContent>
                            <Table>
                                <TableHeader>
                                    <TableRow>
                                        <TableHead className="w-[50%]">Document Name</TableHead>
                                        <TableHead>Type</TableHead>
                                        <TableHead>Uploaded On</TableHead>
                                        <TableHead><span className="sr-only">Actions</span></TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {client.documents && client.documents.length > 0 ? (
                                        client.documents.map((doc) => (
                                            <TableRow key={doc.id}>
                                                <TableCell className="font-medium flex items-center gap-3">
                                                    {docIcons[doc.type as keyof typeof docIcons] || <FileIcon className="h-5 w-5 text-muted-foreground" />}
                                                    <span>{doc.name}</span>
                                                </TableCell>
                                                <TableCell><Badge variant="secondary">{doc.type}</Badge></TableCell>
                                                <TableCell>{doc.uploadedAt}</TableCell>
                                                <TableCell className="text-right">
                                                    <Button variant="outline" size="sm"><Download className="mr-2 h-4 w-4" />Download</Button>
                                                </TableCell>
                                            </TableRow>
                                        ))
                                    ) : (
                                        <TableRow>
                                            <TableCell colSpan={4} className="h-24 text-center">
                                                No documents uploaded yet.
                                            </TableCell>
                                        </TableRow>
                                    )}
                                </TableBody>
                            </Table>
                        </CardContent>
                    </Card>
                </div>
            </div>
             <AddClientDialog 
                isOpen={isEditDialogOpen} 
                onOpenChange={setEditDialogOpen} 
                onSuccess={() => { /* Revalidation will refresh the data */ }} 
                client={client} 
            />
        </div>
    );
}
