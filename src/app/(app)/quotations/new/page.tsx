
'use client';

import { Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { getNewQuotationInitialDataAction, getNewQuotationInitByIdAction } from '@/app/actions';
import { QuotationDetails } from '@/components/quotation-details';
import { Skeleton } from '@/components/ui/skeleton';
import { useEffect, useState } from 'react';
import type { CompanySettings, Lead, QuotationWithLead, Client } from '@/lib/types';

function NewQuotationContent() {
    const searchParams = useSearchParams();
    const leadId = searchParams.get('leadId');
    const clientId = searchParams.get('clientId');

    const [settings, setSettings] = useState<CompanySettings | null>(null);
    const [entity, setEntity] = useState<Lead | Client | null>(null);
    const [entityType, setEntityType] = useState<'lead' | 'client' | null>(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        if (!leadId && !clientId) {
            setLoading(false);
            return;
        }

        async function fetchData() {
            try {
                // Fetch exactly the entity we need to avoid client-side mismatches
                const { settings, entity, entityType } = await getNewQuotationInitByIdAction({ leadId: leadId || undefined, clientId: clientId || undefined });
                setSettings(settings);
                setEntity(entity);
                setEntityType(entityType);
            } catch (error) {
                console.error("Failed to fetch initial data for new quotation", error);
            } finally {
                setLoading(false);
            }
        }
        fetchData();
    }, [leadId, clientId]);

    if (loading) {
        return (
            <div className="p-8 space-y-4">
                <Skeleton className="h-10 w-1/4" />
                <Skeleton className="h-8 w-1/2" />
                <div className="pt-4">
                    <Skeleton className="h-64 w-full" />
                    <Skeleton className="h-32 w-full mt-4" />
                </div>
            </div>
        );
    }
    
    if (!settings) {
        return <div className="p-8">Error: Company settings could not be loaded or initialized.</div>
    }
    if (!entity) {
        if (leadId) {
            return <div className="p-8">Error: Selected lead was not found. It may have been removed. Please pick another lead.</div>
        }
        if (clientId) {
            return <div className="p-8">Error: Selected client was not found. It may have been removed. Please pick another client.</div>
        }
        return <div className="p-8">Error: Lead/Client not specified.</div>
    }

    // Create a temporary quotation object to pass to the details component
    // It will know it's a new quote because it lacks a real ID and status.
    const tempQuotation: QuotationWithLead = {
        id: `temp_${entity.id}`,
        quotationCode: 'TEMP-CODE',
        leadId: entity.id,
        status: 'Draft',
        lastUpdated: new Date().toISOString(),
        cancellationReason: null,
        data: {
            leadName: entity.name,
            leadCountry: entity.country,
            leadEmail: entity.email,
            leadContactPerson: entity.contactPerson,
            items: [],
            company: 'Makka',
        },
        // If the source is a client, we still need a Lead-like object for the component.
        // Construct a minimal compatible lead object from client data.
        lead: (entityType === 'lead'
            ? (entity as Lead)
            : ({
                id: entity.id,
                name: entity.name,
                contactPerson: (entity as Client).contactPerson,
                email: entity.email,
                country: entity.country,
                source: 'Client',
                identificationType: (entity as any).identificationType ?? null,
                identificationValue: (entity as any).identificationValue ?? null,
            } as unknown as Lead)
        ),
    };

    return <QuotationDetails initialQuotation={tempQuotation} settings={settings} user={null} isNew />;
}

export default function NewQuotationPage() {
    return (
        <Suspense fallback={
            <div className="p-8 space-y-4">
                <Skeleton className="h-10 w-1/4" />
                <Skeleton className="h-8 w-1/2" />
                <div className="pt-4">
                    <Skeleton className="h-64 w-full" />
                    <Skeleton className="h-32 w-full mt-4" />
                </div>
            </div>
        }>
            <NewQuotationContent />
        </Suspense>
    );
}
