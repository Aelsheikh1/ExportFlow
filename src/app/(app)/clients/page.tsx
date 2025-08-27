import { getClients } from "@/lib/data";
import { ClientsTable } from "@/components/clients-table";

export default async function ClientsPage() {
    const clients = await getClients();
    return <ClientsTable clients={clients} />;
}
