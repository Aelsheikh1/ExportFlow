
import { getOrderById, getCompanySettings } from "@/lib/data";
import { ExportOrderDetailsPage } from "@/components/export-order-details-page";
import { notFound } from "next/navigation";

export default async function OrderDetailsPage({ params }: { params: { id: string } }) {
    const orderData = await getOrderById(params.id);
    const settings = await getCompanySettings();

    if (!orderData || !settings) {
        return notFound();
    }

    return <ExportOrderDetailsPage orderData={orderData} settings={settings} />;
}
