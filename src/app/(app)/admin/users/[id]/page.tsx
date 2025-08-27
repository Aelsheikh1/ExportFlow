import { notFound, redirect } from 'next/navigation';
import { getUserById } from '@/lib/data';
import { AdminUserDetails } from '@/components/admin-user-details';
import { validateRequest } from '@/lib/auth/validate';

export default async function AdminUserPage({ params }: { params: { id: string } }) {
    // First, validate if the current user is an admin.
    const { user: loggedInUser } = await validateRequest();
    if (!loggedInUser || loggedInUser.role !== 'admin') {
        redirect('/login'); // Or to an access denied page
    }
    
    // Then, fetch the user to be edited.
    const userToEdit = await getUserById(params.id);

    // If the user doesn't exist, show a 404 page.
    if (!userToEdit) {
        notFound();
    }

    return (
        <AdminUserDetails user={userToEdit} />
    );
}