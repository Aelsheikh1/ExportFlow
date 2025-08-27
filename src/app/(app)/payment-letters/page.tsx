
import { getPaymentLetters } from "@/lib/data";
import { PaymentLettersTable } from "@/components/payment-letters/payment-letters-table";
import { validateRequest } from "@/lib/auth/validate";

export default async function PaymentLettersPage() {
    const { user } = await validateRequest();
    const paymentLetters = await getPaymentLetters();

    return (
        <div className="space-y-6">
            <PaymentLettersTable initialLetters={paymentLetters} user={user} />
        </div>
    );
}
