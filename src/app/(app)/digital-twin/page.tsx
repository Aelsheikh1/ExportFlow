
import { getClients, getExportOrders } from "@/lib/data";
import { DigitalTwinView } from "@/components/digital-twin/DigitalTwinView";

export default async function DigitalTwinPage() {
  const allOrders = await getExportOrders();
  const clients = await getClients();

  // Filter out archived orders before passing them to the view
  const orders = allOrders.filter(o => o.status !== 'Archived');

  return <DigitalTwinView initialOrders={orders} clients={clients} />;
}
