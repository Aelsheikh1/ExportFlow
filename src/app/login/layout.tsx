import { validateRequest } from "@/lib/auth/validate";
import { redirect } from "next/navigation";

export default async function AuthLayout({
    children
}: {
    children: React.ReactNode;
}) {
    const { user } = await validateRequest();

    if (user) {
        if (user.role === 'admin') {
            return redirect('/admin');
        }
        return redirect('/dashboard');
    }

    return <>{children}</>;
}
