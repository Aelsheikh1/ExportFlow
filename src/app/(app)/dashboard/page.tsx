
import { DashboardStats } from "@/components/dashboard-stats";
import { getExportOrders } from "@/lib/data";
import { validateRequest } from "@/lib/auth/validate";
import { redirect } from "next/navigation";

export default async function DashboardPage() {
  const { user } = await validateRequest();

  if (!user) {
    // This case should be handled by middleware, but it's a good safeguard.
    redirect('/login');
  }

  if (user.role === 'admin') {
    redirect('/admin');
  }

  const allOrders = await getExportOrders();
  const activeOrders = allOrders.filter(o => o.status !== 'Archived');

  const countryStats = activeOrders.reduce((acc, c) => {
    acc[c.destinationCountry] = (acc[c.destinationCountry] || 0) + 1;
    return acc;
  }, {} as Record<string, number>);

  const countryChartData = Object.entries(countryStats).map(([name, value]) => ({ name, value }));

  const goodsStats = activeOrders.reduce((acc, c) => {
    acc[c.goodsType] = (acc[c.goodsType] || 0) + 1;
    return acc;
  }, {} as Record<string, number>);
  
  const goodsChartData = Object.entries(goodsStats).map(([name, value]) => ({ name, value }));

  const clientIdsWithActiveOrders = new Set(
    activeOrders.map(o => o.data.clientName).filter(Boolean)
  );

  const stats = {
    totalOrders: activeOrders.length,
    totalClients: clientIdsWithActiveOrders.size,
    completedOrders: activeOrders.filter(c => c.status === 'Completed').length,
    countryChartData,
    goodsChartData,
  }

  return (
    <div className="space-y-6">
      <DashboardStats stats={stats} />
    </div>
  );
}
