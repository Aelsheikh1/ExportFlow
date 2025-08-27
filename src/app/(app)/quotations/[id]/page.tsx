
import { getQuotationById, getCompanySettings } from "@/lib/data";
import { QuotationDetails } from "@/components/quotation-details";
import { notFound } from "next/navigation";
import { validateRequest } from "@/lib/auth/validate";

export default async function QuotationDetailsPage({ params }: { params: { id: string } }) {
    const quotation = await getQuotationById(params.id);
    const settings = await getCompanySettings();
    const { user } = await validateRequest();

    if (!quotation) {
        notFound();
    }
    
    return <QuotationDetails initialQuotation={quotation} settings={settings} user={user} />;
}
