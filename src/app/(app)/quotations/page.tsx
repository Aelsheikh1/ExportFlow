
import { getQuotations, getLeads, getClients, getExportOrders } from "@/lib/data";
import { QuotationsClient } from "@/components/quotations-client";

export default async function QuotationsPage() {
    const quotations = await getQuotations();
    const leads = await getLeads();
    const clients = await getClients();
    const orders = await getExportOrders();

    return <QuotationsClient initialQuotations={quotations} leads={leads} clients={clients} orders={orders}/>;
}

