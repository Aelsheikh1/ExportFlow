
"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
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
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Card, CardContent } from "@/components/ui/card";
import type { Client } from "@/lib/types";
import { AddClientDialog } from "./add-client-dialog";
import { PlusCircle, MoreHorizontal, Search, Trash2, Loader2 } from "lucide-react";
import { Input } from "@/components/ui/input";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuTrigger,
    DropdownMenuSeparator
  } from "@/components/ui/dropdown-menu";
import { useToast } from "@/hooks/use-toast";
import { deleteClientAction } from "@/app/actions";

interface ClientsTableProps {
    clients: Client[];
}

export function ClientsTable({ clients: initialClients }: ClientsTableProps) {
    const { toast } = useToast();
    const [clients, setClients] = useState(initialClients);
    const [isDialogOpen, setIsDialogOpen] = useState(false);
    const [editingClient, setEditingClient] = useState<Client | undefined>(undefined);
    const [searchTerm, setSearchTerm] = useState("");
    const [isDeleting, startDeleteTransition] = useTransition();
    const [isDeleteDialogOpen, setDeleteDialogOpen] = useState(false);
    const [clientToDelete, setClientToDelete] = useState<Client | null>(null);

    const handleOpenDialog = (client?: Client) => {
        setEditingClient(client);
        setIsDialogOpen(true);
    };

    const handleSuccess = (newOrUpdatedClient?: Client) => {
        if (!newOrUpdatedClient) return;

        const isEditing = clients.some(c => c.id === newOrUpdatedClient.id);
        if (isEditing) {
            setClients(clients.map(c => c.id === newOrUpdatedClient.id ? newOrUpdatedClient : c));
        } else {
            setClients([...clients, newOrUpdatedClient].sort((a,b) => a.name.localeCompare(b.name)));
        }
    };
    
    const handleDeleteClick = (client: Client) => {
        setClientToDelete(client);
        setDeleteDialogOpen(true);
    };

    const handleDeleteConfirm = () => {
        if (!clientToDelete) return;

        startDeleteTransition(async () => {
            const result = await deleteClientAction(clientToDelete.id);
            if (result.success) {
                toast({
                    title: "Client Deleted",
                    description: `${clientToDelete.name} has been successfully deleted.`,
                });
                setClients(clients.filter(c => c.id !== clientToDelete.id));
            } else {
                toast({
                    variant: "destructive",
                    title: "Deletion Failed",
                    description: result.message,
                });
            }
            setClientToDelete(null);
            setDeleteDialogOpen(false);
        });
    };

    const filteredClients = clients.filter(client => {
      const term = searchTerm.toLowerCase();
      const nameMatch = client.name.toLowerCase().includes(term);
      const akaMatch = client.aka && client.aka.toLowerCase().includes(term);
      return nameMatch || akaMatch;
    });

    return (
        <>
            <div className="flex items-center justify-between mb-4 gap-4">
                <div>
                    <h2 className="text-3xl font-bold tracking-tight font-headline">Clients</h2>
                    <p className="text-muted-foreground">Manage your clients and their documents.</p>
                </div>
                <div className="flex items-center gap-2">
                    <div className="relative">
                        <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                        <Input
                            type="search"
                            placeholder="Search by name or AKA..."
                            className="pl-8 sm:w-[300px]"
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                        />
                    </div>
                    <Button onClick={() => handleOpenDialog()}>
                        <PlusCircle className="mr-2 h-4 w-4" />
                        Add Client
                    </Button>
                </div>
            </div>
            <Card>
                <CardContent className="pt-0">
                    <Table>
                        <TableHeader>
                            <TableRow>
                                <TableHead>Name</TableHead>
                                <TableHead>AKA</TableHead>
                                <TableHead>Contact Person</TableHead>
                                <TableHead>Email</TableHead>
                                <TableHead>Country</TableHead>
                                <TableHead><span className="sr-only">Actions</span></TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {filteredClients.map((client) => (
                                <TableRow key={client.id}>
                                    <TableCell className="font-medium">{client.name}</TableCell>
                                    <TableCell className="text-muted-foreground">{client.aka}</TableCell>
                                    <TableCell>{client.contactPerson}</TableCell>
                                    <TableCell>{client.email}</TableCell>
                                    <TableCell>{client.country}</TableCell>
                                    <TableCell className="text-right">
                                        <DropdownMenu>
                                            <DropdownMenuTrigger asChild>
                                                <Button aria-haspopup="true" size="icon" variant="ghost">
                                                    <MoreHorizontal className="h-4 w-4" />
                                                    <span className="sr-only">Toggle menu</span>
                                                </Button>
                                            </DropdownMenuTrigger>
                                            <DropdownMenuContent align="end">
                                                <DropdownMenuLabel>Actions</DropdownMenuLabel>
                                                <DropdownMenuItem asChild>
                                                    <Link href={`/clients/${client.id}`}>View Details</Link>
                                                </DropdownMenuItem>
                                                <DropdownMenuItem onClick={() => handleOpenDialog(client)}>Edit</DropdownMenuItem>
                                                <DropdownMenuSeparator />
                                                <DropdownMenuItem 
                                                    className="text-destructive focus:text-destructive focus:bg-destructive/10"
                                                    onClick={() => handleDeleteClick(client)}
                                                >
                                                    <Trash2 className="mr-2 h-4 w-4"/> Delete
                                                </DropdownMenuItem>
                                            </DropdownMenuContent>
                                        </DropdownMenu>
                                    </TableCell>
                                </TableRow>
                            ))}
                        </TableBody>
                    </Table>
                </CardContent>
            </Card>
            <AddClientDialog 
                isOpen={isDialogOpen} 
                onOpenChange={setIsDialogOpen} 
                onSuccess={handleSuccess}
                client={editingClient}
                allClients={clients}
            />
            <AlertDialog open={isDeleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>Are you absolutely sure?</AlertDialogTitle>
                        <AlertDialogDescription>
                            This action cannot be undone. This will permanently delete the client <strong className="text-foreground">{clientToDelete?.name}</strong>.
                            If this client has existing orders, deletion will fail.
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel>Cancel</AlertDialogCancel>
                        <AlertDialogAction onClick={handleDeleteConfirm} disabled={isDeleting} className="bg-destructive hover:bg-destructive/90 text-destructive-foreground">
                            {isDeleting && <Loader2 className="mr-2 h-4 w-4 animate-spin"/>}
                            Yes, delete client
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </>
    )
}

    
