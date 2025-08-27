
"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { MoreHorizontal, Shield, ShieldCheck, Pencil, Eye, Mail, PlusCircle, Trash2, Loader2 } from "lucide-react";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuTrigger,
    DropdownMenuSeparator
  } from "@/components/ui/dropdown-menu";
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
import type { UserForList } from "@/lib/types";
import { deleteUserAction } from "@/app/actions";
import { useToast } from "@/hooks/use-toast";
import { AddUserDialog } from "./add-user-dialog";
import type { User } from "lucia";

interface UsersTableProps {
    users: UserForList[];
    currentUser: User;
}

export function UsersTable({ users: initialUsers, currentUser }: UsersTableProps) {
    const { toast } = useToast();
    const [users, setUsers] = useState(initialUsers);
    const [isAddUserDialogOpen, setAddUserDialogOpen] = useState(false);
    const [isDeleteDialogOpen, setDeleteDialogOpen] = useState(false);
    const [userToDelete, setUserToDelete] = useState<UserForList | null>(null);
    const [isDeleting, startDeleteTransition] = useTransition();

    const handleSuccess = (newUser: UserForList) => {
        setUsers(prev => [...prev, newUser].sort((a, b) => a.displayName.localeCompare(b.displayName)));
    };

    const handleDeleteClick = (user: UserForList) => {
        setUserToDelete(user);
        setDeleteDialogOpen(true);
    };

    const handleDeleteConfirm = () => {
        if (!userToDelete) return;
        startDeleteTransition(async () => {
            const result = await deleteUserAction(userToDelete.id);
            if (result.success) {
                toast({ title: "User Deleted", description: result.message });
                setUsers(users.filter(u => u.id !== userToDelete.id));
            } else {
                toast({ variant: "destructive", title: "Error", description: result.message });
            }
            setDeleteDialogOpen(false);
            setUserToDelete(null);
        });
    }

    return (
        <>
            <Card>
                <CardHeader className="flex flex-row items-center justify-between">
                    <div>
                        <CardTitle className="flex items-center gap-2"><Shield className="h-5 w-5"/> User Management</CardTitle>
                        <CardDescription>View, add, edit, or remove user accounts.</CardDescription>
                    </div>
                     <Button onClick={() => setAddUserDialogOpen(true)}>
                        <PlusCircle className="mr-2 h-4 w-4" />
                        Add User
                    </Button>
                </CardHeader>
                <CardContent>
                    <Table>
                        <TableHeader>
                            <TableRow>
                                <TableHead>Display Name</TableHead>
                                <TableHead>Username</TableHead>
                                <TableHead>Email</TableHead>
                                <TableHead>Role</TableHead>
                                <TableHead><span className="sr-only">Actions</span></TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {users.map((user) => (
                                <TableRow key={user.id}>
                                    <TableCell className="font-medium flex items-center gap-2">
                                        {user.role === 'admin' ? <ShieldCheck className="h-5 w-5 text-primary" /> : <Shield className="h-5 w-5 text-muted-foreground" />}
                                        {user.displayName}
                                    </TableCell>
                                    <TableCell className="text-muted-foreground">
                                        @{user.username}
                                    </TableCell>
                                    <TableCell className="text-muted-foreground">
                                        {user.email ? <a href={`mailto:${user.email}`} className="hover:underline flex items-center gap-1"><Mail className="h-4 w-4"/>{user.email}</a> : '-'}
                                    </TableCell>
                                    <TableCell>
                                        <Badge variant={user.role === 'admin' ? 'default' : 'secondary'} className="capitalize">
                                            {user.role}
                                        </Badge>
                                    </TableCell>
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
                                                    <Link href={`/admin/users/${user.id}`}>
                                                        <Eye className="mr-2 h-4 w-4" />
                                                        View / Edit
                                                    </Link>
                                                </DropdownMenuItem>
                                                <DropdownMenuSeparator />
                                                <DropdownMenuItem 
                                                    className="text-destructive focus:text-destructive focus:bg-destructive/10"
                                                    disabled={user.id === currentUser.id}
                                                    onClick={() => handleDeleteClick(user)}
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

            <AddUserDialog 
                isOpen={isAddUserDialogOpen}
                onOpenChange={setAddUserDialogOpen}
                onSuccess={handleSuccess}
            />

            <AlertDialog open={isDeleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>Are you absolutely sure?</AlertDialogTitle>
                        <AlertDialogDescription>
                            This action cannot be undone. This will permanently delete the user <strong className="text-foreground">{userToDelete?.displayName} (@{userToDelete?.username})</strong> and all associated sessions.
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel>Cancel</AlertDialogCancel>
                        <AlertDialogAction onClick={handleDeleteConfirm} disabled={isDeleting} className="bg-destructive hover:bg-destructive/90 text-destructive-foreground">
                            {isDeleting && <Loader2 className="mr-2 h-4 w-4 animate-spin"/>}
                            Yes, delete user
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </>
    )
}
