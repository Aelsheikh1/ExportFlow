
import { getSalesOrders } from "@/lib/data";
import { SalesOrdersClient } from "@/components/sales-orders-client";

export default async function SalesOrdersPage() {
    const salesOrders = await getSalesOrders();
    return <SalesOrdersClient salesOrders={salesOrders} />;
}
