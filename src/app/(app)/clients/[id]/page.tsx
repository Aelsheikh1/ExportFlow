import { getClientById } from "@/lib/data";
import { notFound } from "next/navigation";
import { ClientDetails } from "@/components/client-details-page";

export default async function ClientPage({ params }: { params: { id: string } }) {
    const client = await getClientById(params.id);

    if (!client) {
        notFound();
    }

    return <ClientDetails client={client} />;
}
