
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { validateRequest } from '@/lib/auth/validate';
import { getUsers } from '@/lib/data';
import { UsersTable } from '@/components/admin-users-table';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Eye, LogIn, Users, Settings } from 'lucide-react';
import type { UserForList } from '@/lib/types';

export default async function AdminPage() {
    const { user } = await validateRequest();

    if (!user || user.role !== 'admin') {
        redirect('/dashboard');
    }

    const allUsers: UserForList[] = await getUsers();

    return (
        <div className="space-y-6">
            <div className="flex justify-between items-start">
                <div>
                    <h2 className="text-3xl font-bold tracking-tight font-headline">Admin Dashboard</h2>
                    <p className="text-muted-foreground">Manage application users and access administrative tools.</p>
                </div>
                <Button asChild>
                    <Link href="/admin/settings">
                        <Settings className="mr-2 h-4 w-4" /> Application Settings
                    </Link>
                </Button>
            </div>
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <div className="lg:col-span-2">
                    <UsersTable users={allUsers} currentUser={user} />
                </div>
                <div className="lg:col-span-1">
                    <Card>
                        <CardHeader>
                            <CardTitle className="flex items-center gap-2"><Eye className="h-5 w-5"/> View as Officer</CardTitle>
                            <CardDescription>To see the application from a regular user's perspective, log out and use the quick login credentials for the officer role.</CardDescription>
                        </CardHeader>
                        <CardContent>
                            <p className="text-sm text-muted-foreground mb-4">
                                You can use the "Quick Login as Officer" button on the login page.
                            </p>
                            <Button asChild variant="outline">
                                <Link href="/login">
                                    <LogIn className="mr-2 h-4 w-4" /> Go to Login Page
                                </Link>
                            </Button>
                        </CardContent>
                    </Card>
                </div>
            </div>
        </div>
    );
}
