
import { getExportOrders } from "@/lib/data";
import { getCalendarEventsAction } from "@/app/actions";
import { LogisticsTable } from "@/components/logistics-table";
import type { ExportOrderForList, CalendarEvent } from "@/lib/types";

export default async function ExportLogisticsPage() {
    const orders: ExportOrderForList[] = await getExportOrders();
    const events: CalendarEvent[] = await getCalendarEventsAction();

    const filteredOrders = orders.filter(o => 
        ['SO Generated', 'Shipping', 'Completed', 'Legal Review', 'Goods Prep', 'Ready for Shipping', 'In Transit'].includes(o.status)
    );

    return (
        <div className="space-y-6">
            <LogisticsTable initialOrders={filteredOrders} initialEvents={events} />
        </div>
    );
}
