
import { getExportOrders, getCompanySettings } from "@/lib/data";
import { KpiClient } from "@/components/kpi/kpi-client";
import { calculateAllOrderKpis } from "@/lib/kpi-utils";

export default async function PerformancePage() {
    const orders = await getExportOrders();
    const settings = await getCompanySettings();
    const kpiData = calculateAllOrderKpis(orders, settings.kpiSettings);

    return (
        <div className="space-y-6">
             <div>
                <h2 className="text-3xl font-bold tracking-tight font-headline">Order Performance KPIs</h2>
                <p className="text-muted-foreground">
                    Analyze the lead time for each stage of your export orders against configured targets (in business days).
                </p>
            </div>
            <KpiClient initialData={kpiData} />
        </div>
    );
}
