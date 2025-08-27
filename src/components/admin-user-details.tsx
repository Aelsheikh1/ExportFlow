
"use client";

import { useState, useTransition } from 'react';
import Link from 'next/link';
import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";

import type { UserForList } from "@/lib/types";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { updateUserAction } from "@/app/actions";
import { ChevronLeft, Shield, ShieldCheck, Loader2, Save, User, Mail } from "lucide-react";

const userSchema = z.object({
    displayName: z.string().min(2, "Display name must be at least 2 characters."),
    email: z.string().email("Invalid email address.").optional().or(z.literal('')),
    role: z.enum(["admin", "officer"]),
});

type UserFormValues = z.infer<typeof userSchema>;

interface AdminUserDetailsProps {
    user: UserForList;
}

export function AdminUserDetails({ user }: AdminUserDetailsProps) {
    const { toast } = useToast();
    const [isPending, startTransition] = useTransition();

    const form = useForm<UserFormValues>({
        resolver: zodResolver(userSchema),
        defaultValues: {
            displayName: user.displayName,
            email: user.email || '',
            role: user.role,
        },
    });

    const onSubmit = (values: UserFormValues) => {
        startTransition(async () => {
            const dataToSave = {
                ...values,
                email: values.email || null, // Convert empty string to null for the database
            };
            const result = await updateUserAction(user.id, dataToSave);
            if (result.success) {
                toast({ title: "User Updated", description: result.message });
            } else {
                toast({ variant: "destructive", title: "Update Failed", description: result.message });
            }
        });
    };

    return (
        <div className="space-y-6">
            <div>
                <Button variant="ghost" asChild className="-ml-4">
                    <Link href="/admin">
                        <ChevronLeft className="mr-2 h-4 w-4" />
                        Back to Users
                    </Link>
                </Button>
            </div>
            <Card className="max-w-2xl">
                <CardHeader>
                    <div className="flex items-center gap-3">
                        {user.role === 'admin' ? <ShieldCheck className="h-8 w-8 text-primary" /> : <Shield className="h-8 w-8 text-muted-foreground" />}
                        <div>
                            <CardTitle>{user.displayName}</CardTitle>
                            <CardDescription>@{user.username}</CardDescription>
                        </div>
                    </div>
                </CardHeader>
                <CardContent>
                    <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
                        <div className="space-y-2">
                            <Label htmlFor="displayName">Display Name (First & Last Name)</Label>
                            <Input id="displayName" {...form.register('displayName')} />
                            {form.formState.errors.displayName && <p className="text-sm text-destructive">{form.formState.errors.displayName.message}</p>}
                        </div>
                         <div className="space-y-2">
                            <Label htmlFor="email">Email (Optional)</Label>
                            <Input id="email" type="email" {...form.register('email')} />
                            {form.formState.errors.email && <p className="text-sm text-destructive">{form.formState.errors.email.message}</p>}
                        </div>

                        <div className="space-y-2">
                            <Label htmlFor="role">User Role</Label>
                            <Controller
                                control={form.control}
                                name="role"
                                render={({ field }) => (
                                    <Select onValueChange={field.onChange} value={field.value}>
                                        <SelectTrigger id="role" className="w-[200px]">
                                            <SelectValue placeholder="Select a role" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="officer">
                                                <div className="flex items-center gap-2">
                                                    <Shield className="h-4 w-4" /> Officer
                                                </div>
                                            </SelectItem>
                                            <SelectItem value="admin">
                                                 <div className="flex items-center gap-2">
                                                    <ShieldCheck className="h-4 w-4" /> Admin
                                                </div>
                                            </SelectItem>
                                        </SelectContent>
                                    </Select>
                                )}
                            />
                            <p className="text-sm text-muted-foreground">
                                Admins can manage users and settings. Officers can manage orders.
                            </p>
                        </div>
                        <div className="flex justify-end">
                            <Button type="submit" disabled={isPending}>
                                {isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                                <Save className="mr-2 h-4 w-4" />
                                Save Changes
                            </Button>
                        </div>
                    </form>
                </CardContent>
            </Card>
        </div>
    );
}
