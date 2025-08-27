
import { getExportOrders, getClients } from "@/lib/data";
import { ReportingClient } from "@/components/reporting-client";

export default async function ReportingPage() {
    const orders = await getExportOrders();
    const clients = await getClients();

    return (
        <ReportingClient orders={orders} clients={clients} />
    );
}
