import { validateRequest } from '@/lib/auth/validate';
import { redirect } from 'next/navigation';

export default async function Home() {
    const { user } = await validateRequest();

    if (!user) {
        return redirect('/login');
    }

    if (user.role === 'admin') {
        return redirect('/admin');
    }

    return redirect('/dashboard');
}
