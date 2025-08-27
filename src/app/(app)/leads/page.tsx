
import { LeadsClient } from "@/components/leads-client";
import { getLeadsWithQuotations } from "@/lib/data";

export default async function LeadsPage() {
    const leads = await getLeadsWithQuotations();
    return <LeadsClient leads={leads} />;
}
