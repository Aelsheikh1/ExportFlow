
import { getExportOrders, getClients, getCompanySettings } from "@/lib/data";
import { ExportOrdersClient } from "@/components/export-orders-client";
import type { ExportOrderForList } from "@/lib/types";

export default async function ExportOrdersPage() {
    const orders: ExportOrderForList[] = await getExportOrders();
    const clients = await getClients();
    const settings = await getCompanySettings();
    return <ExportOrdersClient orders={orders} clients={clients} settings={settings} />;
}
