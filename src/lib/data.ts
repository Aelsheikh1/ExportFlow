
import { db } from './db';
import * as schema from './db/schema';
import { eq, sql, asc, desc, and, or, inArray, isNull, not } from 'drizzle-orm';
import { format, add, parseISO, addDays as dateAddDays, subDays } from 'date-fns';
import { randomBytes } from 'crypto';
import type { ExportOrderWithClient, CompanySettings, BankDetails, Client, NewExportOrderData, GeneratedDocument, ClientDocument, ExportOrderForList, ExportOrderData, HsCode, ExportOrder, UploadedDocument, PaymentLetter, PaymentBeneficiary, PaymentLetterWithDetails, UserForList, SharableQuotation, NewUser, CompanyKey, CompanyProfile, Lead, Quotation, QuotationData, QuotationWithLead, SalesOrderForList } from './types';
import { toWords } from 'number-to-words';
import Handlebars from 'handlebars';
import { hashPassword } from './auth/utils';

const generateId = (length: number): string => {
    return randomBytes(Math.ceil(length / 2)).toString("hex").slice(0, length);
}

// --- Data Access Functions ---

export const getCompanySettings = async (): Promise<CompanySettings> => {
    const res = await db.query.settings.findFirst({ where: eq(schema.settings.key, 'company') });
    if (!res) {
        console.error("Critical: Company settings not found in database.");
        throw new Error("Company settings not found. Please check database seeding.");
    }
    // The value is stored as a JSON string, so we need to parse it.
    if (typeof res.value === 'string') {
        try {
            return JSON.parse(res.value);
        } catch (e) {
            console.error("Failed to parse company settings JSON:", e);
            throw new Error("Could not parse company settings.");
        }
    }
    return res.value;
};

export const updateCompanySettings = async (newSettingsData: Partial<CompanySettings>): Promise<CompanySettings> => {
    const currentSettings = await getCompanySettings();
    const updatedSettings = { ...currentSettings, ...newSettingsData };
    await db.update(schema.settings)
        .set({ value: updatedSettings })
        .where(eq(schema.settings.key, 'company'));
    return updatedSettings;
};

// Lead and Quotation Functions
export async function getLeads(): Promise<Lead[]> {
    return db.query.leads.findMany({
        orderBy: [asc(schema.leads.name)]
    });
}
export async function getLeadsWithQuotations(): Promise<(Lead & { quotations: Quotation[] })[]> {
    return db.query.leads.findMany({
        with: {
            quotations: {
                orderBy: [desc(schema.quotations.lastUpdated)]
            }
        },
        orderBy: [asc(schema.leads.name)]
    });
}

export async function addLead(leadData: Omit<Lead, 'id'>): Promise<Lead> {
    const idValue = leadData.identificationValue?.trim();
    
    if (idValue) {
        const existingClient = await db.query.clients.findFirst({
            where: and(
                eq(schema.clients.identificationType, leadData.identificationType!),
                eq(schema.clients.identificationValue, idValue)
            )
        });
        if (existingClient) throw new Error(`A client with this identifier already exists: ${existingClient.name}`);
        
        const existingLead = await db.query.leads.findFirst({
            where: and(
                eq(schema.leads.identificationType, leadData.identificationType!),
                eq(schema.leads.identificationValue, idValue)
            )
        });
        if (existingLead) throw new Error(`A lead with this identifier already exists: ${existingLead.name}`);
    }

    const newId = `lead_${generateId(15)}`;
    const newLead = { id: newId, ...leadData };
    await db.insert(schema.leads).values(newLead);
    return newLead;
}

export async function updateLead(leadId: string, leadData: Omit<Lead, 'id'>): Promise<Lead> {
    const [updatedLead] = await db.update(schema.leads)
        .set(leadData)
        .where(eq(schema.leads.id, leadId))
        .returning();
    if (!updatedLead) {
        throw new Error("Lead not found or failed to update.");
    }
    return updatedLead;
}

export async function deleteLead(leadId: string): Promise<boolean> {
    // The schema is set to cascade delete quotations, so this is safe.
    const result = await db.delete(schema.leads).where(eq(schema.leads.id, leadId));
    return result.changes > 0;
}

export async function addQuotation(leadId: string, data: Partial<QuotationData>): Promise<Quotation> {
    const lead = await db.query.leads.findFirst({ where: eq(schema.leads.id, leadId) });
    if (!lead) {
        throw new Error("Lead not found.");
    }

    const latestQuotation = await db.query.quotations.findFirst({
        orderBy: [desc(schema.quotations.quotationCode)],
    });

    let nextIdNumber = 1;
    if (latestQuotation && latestQuotation.quotationCode.startsWith('QT')) {
        const lastId = parseInt(latestQuotation.quotationCode.substring(2), 10);
        if (!isNaN(lastId)) {
            nextIdNumber = lastId + 1;
        }
    }
    const newQuotationCode = `QT${nextIdNumber.toString().padStart(6, '0')}`;
    
    const newQuotation: Quotation = {
        id: `quo_${generateId(15)}`,
        quotationCode: newQuotationCode,
        leadId: leadId,
        status: 'Draft',
        lastUpdated: new Date().toISOString(),
        cancellationReason: null,
        data: {
            ...data,
            leadName: lead.name,
            leadCountry: lead.country,
            leadEmail: lead.email,
            leadContactPerson: lead.contactPerson,
        },
    };

    await db.insert(schema.quotations).values(newQuotation);
    return newQuotation;
}

export async function getQuotationById(id: string): Promise<(Quotation & { lead: Lead }) | undefined> {
    return db.query.quotations.findFirst({
        where: eq(schema.quotations.id, id),
        with: {
            lead: true
        }
    });
};

export async function getQuotations(): Promise<QuotationWithLead[]> {
    return db.query.quotations.findMany({
        with: {
            lead: true,
        },
        orderBy: [desc(schema.quotations.lastUpdated)]
    });
}

export async function deleteQuotation(id: string): Promise<boolean> {
    const result = await db.delete(schema.quotations).where(eq(schema.quotations.id, id));
    return result.changes > 0;
}

export const getClients = async (): Promise<Client[]> => {
    return db.query.clients.findMany({ orderBy: [asc(schema.clients.name)] });
};

export const getClientById = async (id: string): Promise<Client & { documents: ClientDocument[] } | undefined> => {
    return db.query.clients.findFirst({
        where: eq(schema.clients.id, id),
        with: {
            documents: { orderBy: [desc(schema.clientDocuments.uploadedAt)] }
        }
    });
}

export const addClient = async (clientData: Omit<Client, 'id' | 'documents'>): Promise<Client> => {
    const idValue = clientData.identificationValue?.trim();
    if (idValue) {
        const existingClient = await db.query.clients.findFirst({
            where: and(
                eq(schema.clients.identificationType, clientData.identificationType!),
                eq(schema.clients.identificationValue, idValue)
            )
        });
        if (existingClient) throw new Error(`A client with this identifier already exists: ${existingClient.name}`);

        const existingLead = await db.query.leads.findFirst({
            where: and(
                eq(schema.leads.identificationType, clientData.identificationType!),
                eq(schema.leads.identificationValue, idValue)
            )
        });
        if (existingLead) throw new Error(`A lead with this identifier already exists: ${existingLead.name}`);
    }


    const newId = generateId(15);
    const newClient = { id: newId, ...clientData };
    await db.insert(schema.clients).values(newClient);
    return newClient as Client;
}

export const editClient = async (id: string, clientData: Omit<Client, 'id' | 'documents'>): Promise<Client | null> => {
    const result = await db.update(schema.clients)
        .set(clientData)
        .where(eq(schema.clients.id, id))
        .returning();
    return result[0] || null;
}

export const deleteClient = async (clientId: string): Promise<void> => {
    // Check if client has any orders
    const existingOrders = await db.query.exportOrders.findFirst({
        where: eq(schema.exportOrders.clientId, clientId)
    });

    if (existingOrders) {
        throw new Error("Cannot delete client. This client is associated with existing export orders. Please archive the orders first.");
    }

    await db.delete(schema.clients).where(eq(schema.clients.id, clientId));
}


export const addClientDocument = async (clientId: string, documentName: string, type: string): Promise<ClientDocument> => {
    const newDoc = {
        id: `doc_${generateId(15)}`,
        clientId,
        name: documentName,
        type,
        uploadedAt: new Date().toISOString().split('T')[0],
        url: '#' // Placeholder for actual file storage URL
    };
    await db.insert(schema.clientDocuments).values(newDoc);
    return newDoc;
}

export const getExportOrders = async (): Promise<ExportOrderForList[]> => {
    const orders = await db.query.exportOrders.findMany({
        with: {
            client: { columns: { name: true, aka: true } },
            generatedDocuments: true,
            uploadedDocuments: true,
        },
        orderBy: [desc(schema.exportOrders.lastUpdated)]
    });

    const quotationIds = orders.map(o => o.quotationId).filter(Boolean) as string[];
    let quotations: QuotationWithLead[] = [];
    if (quotationIds.length > 0) {
        quotations = await db.query.quotations.findMany({
            where: inArray(schema.quotations.id, quotationIds),
            with: { lead: true }
        });
    }
    const quotationsMap = new Map(quotations.map(q => [q.id, q]));

    // Manually construct the object to ensure it's serializable and matches the type
    return orders.map(order => ({
        id: order.id,
        orderCode: order.orderCode,
        status: order.status,
        company: order.company,
        lastUpdated: order.lastUpdated,
        version: order.version,
        destinationCountry: order.destinationCountry,
        goodsType: order.goodsType,
        archiveReason: order.archiveReason,
        data: order.data,
        clientName: order.client?.name || 'Unknown Client',
        clientAka: order.client?.aka || '',
        generatedDocuments: order.generatedDocuments,
        uploadedDocuments: order.uploadedDocuments,
        quotationId: order.quotationId,
        quotation: order.quotationId ? quotationsMap.get(order.quotationId) || null : null,
    }));
};

export const getOrderById = async (id: string): Promise<ExportOrderWithClient | undefined> => {
    const order = await db.query.exportOrders.findFirst({
        where: eq(schema.exportOrders.id, id),
        with: {
            client: true,
            generatedDocuments: { orderBy: [desc(schema.generatedDocuments.id)]},
            uploadedDocuments: { orderBy: [desc(schema.uploadedDocuments.uploadedAt)]},
            paymentLetters: {
                with: { beneficiaries: true },
                orderBy: [desc(schema.paymentLetters.letterDate)]
            },
        }
    });

    if (!order) return undefined;

    let quotation: QuotationWithLead | null = null;
    if (order.quotationId) {
        quotation = await db.query.quotations.findFirst({ 
            where: eq(schema.quotations.id, order.quotationId),
            with: { lead: true },
        }) || null;
    }

    return {
        ...order,
        clientName: order.client?.name || 'Unknown Client',
        data: order.data as ExportOrderData,
        quotation: quotation,
    };
}

export const getSalesOrders = async (): Promise<SalesOrderForList[]> => {
    const orders = await db.query.exportOrders.findMany({
        where: inArray(schema.exportOrders.status, ['SO Generated', 'Shipping', 'Completed']),
        with: {
            client: { columns: { name: true } },
            generatedDocuments: {
                where: eq(schema.generatedDocuments.docType, 'Sales Order'),
                orderBy: [desc(schema.generatedDocuments.id)],
                limit: 1,
            },
        },
        orderBy: [desc(sql`data ->> '$.salesOrderDate'`)],
    });

    return orders.map(order => ({
        id: order.id,
        orderCode: order.orderCode,
        status: order.status,
        destinationCountry: order.destinationCountry,
        data: order.data,
        clientName: order.client?.name || 'Unknown Client',
        salesOrderDocument: order.generatedDocuments[0] || null,
    }));
};

export const addExportOrder = async (orderData: NewExportOrderData): Promise<schema.ExportOrder> => {
    const client = await getClientById(orderData.clientId);
    if (!client) throw new Error('Client not found');

    const newId = generateId(15);
    const expoOrdersCountResult = await db.select({ count: sql<number>`count(*)` }).from(schema.exportOrders).where(sql`${schema.exportOrders.orderCode} like 'EXP%'`);
    const orderCode = `EXP${(expoOrdersCountResult[0].count + 1).toString().padStart(3, '0')}`;
    const totalAmount = (orderData.items || []).reduce((sum, item) => sum + (item.quantity || 0) * (item.unitPrice || 0), 0);

    const newOrderData: schema.ExportOrder = {
        id: newId,
        orderCode,
        clientId: orderData.clientId,
        company: orderData.company,
        status: 'Draft' as const,
        lastUpdated: format(new Date(), 'yyyy-MM-dd'),
        version: 1,
        destinationCountry: orderData.destinationCountry,
        goodsType: orderData.goodsType,
        archiveReason: null,
        quotationId: null,
        data: {
            ...orderData,
            clientName: client.name,
            clientAddress: 'Amman, Dabouq, King Abdulla 2 street, Al bandar complex for sweets and food 11822.', // Example, should be on client model
            clientTel: '00962797008245', // Example
            clientEmail: client.email,
            packingListNumber: '', // Will be set later
            invoiceDate: format(new Date(), 'yyyy-MM-dd'),
            totalAmount: totalAmount.toFixed(2),
            items: (orderData.items || []).map((item, index) => ({
                ...item,
                id: `item-${newId}-${index}`,
                totalPrice: (item.quantity || 0) * (item.unitPrice || 0),
            })),
            // Digital Twin Dates
            orderCreationDate: format(new Date(), 'yyyy-MM-dd HH:mm:ss'),
        },
    };

    const [insertedOrder] = await db.insert(schema.exportOrders).values(newOrderData).returning();
    return insertedOrder;
};

export const updateOrder = async (orderId: string, dataToUpdate: Partial<Omit<ExportOrder, 'id'>>): Promise<void> => {
    await db.update(schema.exportOrders)
      .set({ ...dataToUpdate, lastUpdated: format(new Date(), 'yyyy-MM-dd') })
      .where(eq(schema.exportOrders.id, orderId));
};

export const archiveExportOrder = async (orderId: string, reason: string): Promise<void> => {
    await db.update(schema.exportOrders).set({
        status: 'Archived',
        archiveReason: reason,
        lastUpdated: format(new Date(), 'yyyy-MM-dd')
    }).where(eq(schema.exportOrders.id, orderId));
}

export const addGeneratedDocument = async (orderId: string, doc: Omit<GeneratedDocument, 'id'|'orderId'>): Promise<void> => {
    await db.insert(schema.generatedDocuments).values({ ...doc, orderId });
}

export const deleteGeneratedDocument = async (docId: number): Promise<void> => {
    await db.delete(schema.generatedDocuments).where(eq(schema.generatedDocuments.id, docId));
}

export const addUploadedDocument = async (orderId: string, documentName: string, docType: string, url: string): Promise<UploadedDocument> => {
    const newDoc: UploadedDocument = {
        id: `up-doc-${generateId(15)}`,
        orderId: orderId,
        name: documentName,
        type: docType,
        uploadedAt: new Date().toISOString().split('T')[0],
        url: url,
    };
    await db.insert(schema.uploadedDocuments).values(newDoc);
    return newDoc;
}

export const getUploadedDocumentById = async (id: string): Promise<UploadedDocument | undefined> => {
    return db.query.uploadedDocuments.findFirst({
        where: eq(schema.uploadedDocuments.id, id),
    });
};

export const deleteUploadedDocument = async (docId: string): Promise<void> => {
    await db.delete(schema.uploadedDocuments).where(eq(schema.uploadedDocuments.id, docId));
}

const getBankDetailsHtml = (bankDetails?: BankDetails) => {
    if (!bankDetails) return '';
    return `
      <div style="background-color: #f3f4f6; padding: 1.5rem; border-radius: 0.5rem; margin-top: 1.5rem;">
        <h3 style="font-size: 1.125rem; font-weight: 600; color: #1f2937; margin-bottom: 1rem;">Bank Details for Wire Transfer</h3>
        <table style="width: 100%; font-size: 0.875rem; border-collapse: collapse;">
          <tr style="border-bottom: 1px solid #e5e7eb;">
            <td style="padding: 0.75rem 0; font-weight: 500; color: #4b5563; width: 150px;">Bank Name</td>
            <td style="padding: 0.75rem 0; font-weight: 600;">${bankDetails.bankName}</td>
          </tr>
          <tr style="border-bottom: 1px solid #e5e7eb;">
            <td style="padding: 0.75rem 0; font-weight: 500; color: #4b5563;">Account Name</td>
            <td style="padding: 0.75rem 0; font-weight: 600;">${bankDetails.accountName}</td>
          </tr>
          <tr style="border-bottom: 1px solid #e5e7eb;">
            <td style="padding: 0.75rem 0; font-weight: 500; color: #4b5563;">Account Number</td>
            <td style="padding: 0.75rem 0; font-weight: 600;">${bankDetails.accountNumber}</td>
          </tr>
          <tr style="border-bottom: 1px solid #e5e7eb;">
            <td style="padding: 0.75rem 0; font-weight: 500; color: #4b5563;">SWIFT/BIC Code</td>
            <td style="padding: 0.75rem 0; font-weight: 600;">${bankDetails.swiftBic || 'N/A'}</td>
          </tr>
          <tr>
            <td style="padding: 0.75rem 0; font-weight: 500; color: #4b5563;">IBAN</td>
            <td style="padding: 0.75rem 0; font-weight: 600;">${bankDetails.iban || 'N/A'}</td>
          </tr>
        </table>
        <p style="font-size: 0.75rem; margin-top: 1rem; color: #6b7280;">Please include the Invoice Number in your transfer reference.</p>
      </div>
    `;
};

const templates: Record<string, string> = {
    'Commercial Invoice': `
    <!DOCTYPE html>
    <html>
      <head>
        <title>Commercial Invoice - {{expoOrderNumber}}</title>
        <style>
          @import url('https://fonts.googleapis.com/css2?family=Tajawal:wght@400;500;700&display=swap');
          body { font-family: 'Helvetica', 'Arial', sans-serif; color: #000; font-size: 10pt; text-transform: uppercase; }
          .container { max-width: 190mm; margin: auto; background: white; }
          .content { padding: 5mm; }
          table { width: 100%; border-collapse: collapse; }
          .bordered-table th, .bordered-table td { border: 1px solid #000; padding: 4px 6px; }
          .info-table td { padding: 1px 4px; }
          .header-title { font-size: 16pt; font-weight: bold; text-align: center; margin-bottom: 10mm; }
          .section { border: 1px solid #000; margin-bottom: 5mm; }
          .section-title { font-weight: bold; padding: 2px 4px; border-bottom: 1px solid #000; }
          .section-content { padding: 4px; }
          .text-right { text-align: right; }
          .font-bold { font-weight: bold; }
        </style>
      </head>
      <body>
        <div class="container">
          <div style="padding-top: 25mm;"> <!-- Space for letterhead -->
            <div class="header-title">COMMERCIAL INVOICE</div>
          </div>
          <div class="content">
            <table style="margin-bottom: 5mm;">
              <tr>
                <td style="width: 60%; vertical-align: top;">
                  <div class="section">
                    <div class="section-title">CONSIGNEE</div>
                    <div class="section-content">
                      <p class="font-bold">{{clientName}}</p>
                      <p style="white-space: pre-line;">{{clientAddress}}</p>
                    </div>
                  </div>
                </td>
                <td style="width: 40%; vertical-align: top; padding-left: 5mm;">
                  <table class="info-table">
                    <tr><td><span class="font-bold">INVOICE NO.:</span></td><td>{{expoOrderNumber}}</td></tr>
                    <tr><td><span class="font-bold">INVOICE DATE:</span></td><td>{{formatDate invoiceDate}}</td></tr>
                    <tr><td><span class="font-bold">ORDER CODE:</span></td><td>{{orderCode}}</td></tr>
                  </table>
                </td>
              </tr>
            </table>

            <div class="section">
              <div class="section-title">SHIPMENT & TERMS</div>
              <div class="section-content">
                <table class="info-table">
                  <tr>
                    <td style="width: 25%;"><span class="font-bold">PORT OF LOADING:</span></td>
                    <td style="width: 25%;">{{portOfLoading}}</td>
                    <td style="width: 25%;"><span class="font-bold">COUNTRY OF ORIGIN:</span></td>
                    <td style="width: 25%;">{{countryOfOrigin}}</td>
                  </tr>
                  <tr>
                    <td><span class="font-bold">PORT OF DISCHARGE:</span></td>
                    <td>{{portOfDischarge}}</td>
                    <td><span class="font-bold">PAYMENT TERM:</span></td>
                    <td>{{paymentTerm}}</td>
                  </tr>
                   <tr>
                    <td><span class="font-bold">DELIVERY TERM:</span></td>
                    <td colspan="3">{{deliveryTerm}}</td>
                  </tr>
                </table>
              </div>
            </div>
            
            <table class="bordered-table">
              <thead>
                <tr style="background-color: #e8e8e8;">
                  <th style="width: 55%;">ITEM DETAILS</th>
                  <th class="text-right">QUANTITY</th>
                  <th class="text-right">UNIT PRICE</th>
                  <th class="text-right">TOTAL PRICE</th>
                </tr>
              </thead>
              <tbody>
                {{#each items}}
                <tr>
                  <td>
                    <p style="font-weight: bold;">{{this.description}}</p>
                    <p style="font-size: 9pt; color: #6b728b;">HS: {{this.hsCode}}</p>
                    <p style="font-size: 9pt; color: #6b728b; font-family: 'Tajawal', sans-serif;">{{this.arabicDescription}}</p>
                    <p style="font-size: 9pt; color: #6b728b;">
                        NET WT: {{formatNumber this.netWeight}}KG | GROSS WT: {{formatNumber this.grossWeight}}KG
                        {{#if this.length}} | DIM: {{this.length}}x{{this.width}}x{{this.height}}CM{{/if}}
                    </p>
                  </td>
                  <td class="text-right">{{this.quantity}} {{this.uom}}</td>
                  <td class="text-right">{{formatCurrency this.unitPrice ../currency}}</td>
                  <td class="text-right font-bold">{{formatCurrency this.totalPrice ../currency}}</td>
                </tr>
                {{/each}}
              </tbody>
            </table>

            <div style="display: flex; justify-content: flex-end; margin-top: 5mm;">
              <div style="width: 45%;">
                <table class="info-table">
                  {{#if additionalExpenses}}
                  <tr><td>EXPENSES TOTAL</td><td class="text-right">{{formatCurrency expensesTotal currency}}</td></tr>
                  {{/if}}
                  <tr><td>SUBTOTAL</td><td class="text-right">{{formatCurrency subTotal currency}}</td></tr>
                  {{#if discountAmount}}<tr><td>DISCOUNT ({{discountPercentage}}%)</td><td class="text-right">-{{formatCurrency discountAmount currency}}</td></tr>{{/if}}
                  <tr class="font-bold" style="border-top: 1px solid #000;">
                    <td style="padding-top: 4px;">NET TOTAL</td>
                    <td class="text-right" style="padding-top: 4px;">{{formatCurrency netTotal currency}}</td>
                  </tr>
                </table>
              </div>
            </div>
            
            <div style="margin-top: 5mm;">
              <p><span class="font-bold">AMOUNT IN WORDS:</span> {{totalAmountInWords}}</p>
            </div>
          </div>
          <div style="min-height: 25mm;"></div> <!-- Space for footer on letterhead -->
        </div>
      </body>
    </html>
    `,
    'Packing List': `
    <!DOCTYPE html>
    <html>
      <head>
        <title>Packing List - {{expoOrderNumber}}</title>
        <style>
          @import url('https://fonts.googleapis.com/css2?family=Tajawal:wght@400;500;700&display=swap');
          body { font-family: 'Helvetica', 'Arial', sans-serif; color: #000; font-size: 10pt; text-transform: uppercase; }
          .container { max-width: 190mm; margin: auto; background: white; }
          .content { padding: 5mm; }
          table { width: 100%; border-collapse: collapse; }
          .bordered-table th, .bordered-table td { border: 1px solid #000; padding: 4px 6px; }
          .info-table td { padding: 1px 4px; }
          .header-title { font-size: 16pt; font-weight: bold; text-align: center; margin-bottom: 10mm; }
          .section { border: 1px solid #000; margin-bottom: 5mm; }
          .section-title { font-weight: bold; padding: 2px 4px; border-bottom: 1px solid #000; }
          .section-content { padding: 4px; }
          .text-right { text-align: right; }
          .font-bold { font-weight: bold; }
        </style>
      </head>
      <body>
        <div class="container">
          <div style="padding-top: 25mm;"> <!-- Space for letterhead -->
            <div class="header-title">PACKING LIST</div>
          </div>
          <div class="content">
             <table style="margin-bottom: 5mm;">
              <tr>
                <td style="width: 60%; vertical-align: top;">
                  <div class="section">
                    <div class="section-title">CONSIGNEE</div>
                    <div class="section-content">
                      <p class="font-bold">{{clientName}}</p>
                      <p style="white-space: pre-line;">{{clientAddress}}</p>
                    </div>
                  </div>
                </td>
                <td style="width: 40%; vertical-align: top; padding-left: 5mm;">
                  <table class="info-table">
                    <tr><td><span class="font-bold">INVOICE NO.:</span></td><td>{{expoOrderNumber}}</td></tr>
                    <tr><td><span class="font-bold">INVOICE DATE:</span></td><td>{{formatDate invoiceDate}}</td></tr>
                    <tr><td><span class="font-bold">ORDER CODE:</span></td><td>{{orderCode}}</td></tr>
                  </table>
                </td>
              </tr>
            </table>

            <table class="bordered-table">
              <thead>
                <tr style="background-color: #e8e8e8;">
                  <th style="width: 50%;">ITEM DETAILS</th>
                  <th class="text-right">QUANTITY</th>
                  <th class="text-right">NET WT. (KG)</th>
                  <th class="text-right">GROSS WT. (KG)</th>
                </tr>
              </thead>
              <tbody>
                {{#each items}}
                <tr>
                   <td>
                    <p style="font-weight: bold;">{{this.description}}</p>
                    <p style="font-size: 9pt; color: #6b728b;">HS: {{this.hsCode}}</p>
                    <p style="font-size: 9pt; color: #6b728b; font-family: 'Tajawal', sans-serif;">{{this.arabicDescription}}</p>
                    <p style="font-size: 9pt; color: #6b728b;">
                        {{#if this.length}}DIM: {{this.length}}x{{this.width}}x{{this.height}}CM{{/if}}
                    </p>
                  </td>
                  <td class="text-right">{{this.quantity}} {{this.uom}}</td>
                  <td class="text-right">{{formatNumber this.netWeight}}</td>
                  <td class="text-right font-bold">{{formatNumber this.grossWeight}}</td>
                </tr>
                {{/each}}
              </tbody>
              <tfoot>
                <tr class="font-bold" style="background-color: #e8e8e8;">
                    <td class="text-right">TOTALS</td>
                    <td class="text-right">{{totalPackages}}</td>
                    <td class="text-right">{{formatNumber totalNetWeight}}</td>
                    <td class="text-right">{{formatNumber totalGrossWeight}}</td>
                </tr>
              </tfoot>
            </table>
            
             <div style="margin-top: 5mm;">
              <p><span class="font-bold">REMARKS:</span> {{remarks}}</p>
            </div>
          </div>
           <div style="min-height: 25mm;"></div>
        </div>
      </body>
    </html>`,
    'Certificate of Origin': `
    <!DOCTYPE html>
    <html>
      <head>
        <title>Certificate of Origin</title>
        <style>
          @import url('https://fonts.googleapis.com/css2?family=Tajawal:wght@400;500;700&display=swap');
          body { font-family: 'Times New Roman', Times, serif; color: #000; }
          .coo-container { width: 190mm; margin: auto; padding: 10mm; border: 2px solid #000; box-sizing: border-box; }
          table { width: 100%; border-collapse: collapse; font-size: 11px; }
          td, th { border: 1px solid #000; padding: 4px; vertical-align: top; }
          .no-border td { border: none; padding: 2px; }
          .header-title { font-size: 18px; font-weight: bold; text-align: center; }
          .field-label { font-weight: bold; }
        </style>
      </head>
      <body>
        <div style="padding-top: 25mm;"></div>
        <div class="coo-container">
          <div style="text-align: center; padding-bottom: 20px;">
              <h1 style="font-size: 24px; font-weight: bold; margin: 0;">CERTIFICATE OF ORIGIN</h1>
          </div>

          <table>
            <tr>
              <td style="width: 50%;">
                <p><span class="field-label">1. Exporter:</span></p>
                <p>{{companyName}}<br>{{companyAddress}}</p>
              </td>
              <td rowspan="2" style="width: 50%; vertical-align: middle;">
                <p style="text-align: center;">Ref. No.: {{expoOrderNumber}}</p>
              </td>
            </tr>
            <tr>
              <td>
                <p><span class="field-label">2. Consignee:</span></p>
                <p>{{clientName}}<br>{{destinationCountry}}</p>
              </td>
            </tr>
            <tr>
              <td>
                <p><span class="field-label">3. Notify Party:</span></p>
                <p>{{notifyParty}}</p>
              </td>
              <td>
                <p><span class="field-label">4. Country of Origin:</span></p>
                <p>{{countryOfOrigin}}</p>
              </td>
            </tr>
             <tr>
              <td colspan="2">
                <p><span class="field-label">5. Transport details:</span></p>
                <p>From: {{portOfLoading}} &nbsp;&nbsp;&nbsp;&nbsp; To: {{portOfDischarge}}</p>
              </td>
            </tr>
          </table>

          <table style="margin-top: 5px;">
            <thead>
              <tr>
                <th>6. Marks and numbers of packages</th>
                <th>7. Number and kind of packages; description of goods</th>
                <th>8. Gross Weight (KG)</th>
                <th>9. Net Weight (KG)</th>
              </tr>
            </thead>
            <tbody>
              {{#each items}}
              <tr>
                <td>{{../orderCode}}</td>
                <td>
                    <p style="font-weight: bold;">{{this.description}} ({{this.quantity}} {{this.uom}})</p>
                    <p style="font-size: 9pt;">HS: {{this.hsCode}}</p>
                    <p style="font-size: 9pt; font-family: 'Tajawal', sans-serif;">{{this.arabicDescription}}</p>
                    <p style="font-size: 9pt;">
                        NET WT: {{formatNumber this.netWeight}}KG | GROSS WT: {{formatNumber this.grossWeight}}KG
                        {{#if this.length}} | DIM: {{this.length}}x{{this.width}}x{{this.height}}CM{{/if}}
                    </p>
                </td>
                <td style="text-align: right;">{{formatNumber this.grossWeight}}</td>
                <td style="text-align: right;">{{formatNumber this.netWeight}}</td>
              </tr>
              {{/each}}
            </tbody>
            <tfoot>
              <tr>
                <td style="text-align:right; font-weight: bold;">TOTALS</td>
                <td></td>
                <td style="text-align:right; font-weight: bold;">{{formatNumber totalGrossWeight}}</td>
                <td style="text-align:right; font-weight: bold;">{{formatNumber totalNetWeight}}</td>
              </tr>
            </tfoot>
          </table>

          <table style="margin-top: 5px;">
            <tr>
              <td style="width: 50%;">
                <p><span class="field-label">10. Declaration by the exporter</span></p>
                <p>The undersigned hereby declares that the above details and statements are correct; that all the goods were produced in the country stated in field 4 and that they comply with the rules of origin.</p>
                <div style="height: 40px;"></div>
                <p style="border-top: 1px solid #000; padding-top: 5px; margin-top: 20px;">Place, Date, Signature</p>
              </td>
              <td style="width: 50%;">
                <p><span class="field-label">11. Certification</span></p>
                <p>The Chamber of Commerce certifies, on the basis of the documents provided, that the goods specified in this certificate originate in the country shown in field 4.</p>
                <div style="height: 40px;"></div>
                <p style="border-top: 1px solid #000; padding-top: 5px; margin-top: 20px;">Place, Date, Stamp and Signature</p>
              </td>
            </tr>
          </table>
        </div>
      </body>
    </html>
    `,
    'Letter of Credit Form': `
        <h1>Letter of Credit Application</h1>
        <p>This document will contain details relevant to the Letter of Credit.</p>
    `,
    'Guarantee Letter': `
        <h1>Guarantee Letter</h1>
        <p>We hereby guarantee the shipment for the PO associated with this order.</p>
    `,
    'Proforma Invoice': `
    <!DOCTYPE html>
    <html>
      <head>
        <title>Proforma Invoice - {{proformaInvoiceNumber}}</title>
        <style>
          body { font-family: 'Inter', sans-serif; background-color: #f9fafb; color: #111827; }
          .container { max-width: 800px; margin: auto; background: white; box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -2px rgba(0, 0, 0, 0.1); }
          .header { background: #1f2937; color: white; padding: 2rem; }
          .content { padding: 2rem; }
          .footer { background: #f3f4f6; color: #4b5563; padding: 1.5rem; text-align: center; font-size: 0.875rem; }
          table { width: 100%; border-collapse: collapse; }
          th { text-align: left; padding: 0.75rem 1rem; background-color: #f3f4f6; font-weight: 600; }
          td { padding: 0.75rem 1rem; border-bottom: 1px solid #e5e7eb; }
          .text-right { text-align: right; }
          .font-bold { font-weight: 700; }
          .text-lg { font-size: 1.125rem; }
          .text-2xl { font-size: 1.5rem; }
          .mt-4 { margin-top: 1rem; }
          .mb-4 { margin-bottom: 1rem; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <table style="width: 100%;">
              <tr>
                <td>
                  {{#if companyLogoUrl}}<img src="{{companyLogoUrl}}" alt="Company Logo" style="max-height: 50px;"/>{{/if}}
                  <h1 style="font-size: 1.25rem; font-weight: 600; margin-top: 0.5rem;">{{companyName}}</h1>
                </td>
                <td style="text-align: right;">
                  <h2 style="font-size: 1.875rem; font-weight: 700; margin: 0;">PROFORMA INVOICE</h2>
                  <p style="margin: 0.25rem 0 0 0;"># {{proformaInvoiceNumber}}</p>
                </td>
              </tr>
            </table>
          </div>
          <div class="content">
            <table style="width: 100%; margin-bottom: 2rem;">
              <tr>
                <td style="width: 50%; vertical-align: top; padding:0;">
                  <p style="font-weight: 600; color: #6b7280;">BILL TO</p>
                  <p class="font-bold">{{clientName}}</p>
                  <p style="white-space: pre-line;">{{clientAddress}}</p>
                </td>
                <td style="width: 50%; vertical-align: top; padding:0; text-align:right;">
                  <p style="font-weight: 600; color: #6b7280;">Date:</p> <p>{{formatDate proformaInvoiceDate}}</p>
                  <p style="font-weight: 600; color: #6b7280; margin-top: 0.5rem;">Order Code:</p> <p>{{orderCode}}</p>
                </td>
              </tr>
            </table>
            
            <table>
              <thead>
                <tr>
                  <th>Item Description</th>
                  <th class="text-right">Quantity</th>
                  <th class="text-right">Unit Price</th>
                  <th class="text-right">Total</th>
                </tr>
              </thead>
              <tbody>
                {{#each items}}
                <tr>
                  <td>
                    <p class="font-bold">{{this.description}}</p>
                    <p style="font-size: 0.75rem; color: #6b7280;">HS: {{this.hsCode}} | Origin: {{this.countryOfOrigin}}</p>
                  </td>
                  <td class="text-right">{{this.quantity}} {{this.uom}}</td>
                  <td class="text-right">{{formatCurrency this.unitPrice ../currency}}</td>
                  <td class="text-right font-bold">{{formatCurrency this.totalPrice ../currency}}</td>
                </tr>
                {{/each}}
              </tbody>
            </table>

            <div style="display: flex; justify-content: flex-end;" class="mt-4">
              <div style="width: 40%;">
                <table style="width: 100%;">
                  {{#if additionalExpenses}}
                  <tr><td>Expenses Total</td><td class="text-right">{{formatCurrency expensesTotal currency}}</td></tr>
                  {{/if}}
                  <tr><td>Subtotal</td><td class="text-right">{{formatCurrency subTotal currency}}</td></tr>
                  <tr><td>Discount ({{discountPercentage}}%)</td><td class="text-right">-{{formatCurrency discountAmount currency}}</td></tr>
                  <tr class="font-bold text-lg" style="border-top: 2px solid #e5e7eb;">
                    <td style="padding-top: 1rem;">Net Total</td>
                    <td class="text-right" style="padding-top: 1rem;">{{formatCurrency netTotal currency}}</td>
                  </tr>
                </table>
              </div>
            </div>
            
            <div style="border-top: 1px solid #e5e7eb; padding-top: 1rem;" class="mt-4">
              <p style="font-size: 0.875rem; color: #6b7280;"><strong>Amount in Words:</strong> {{totalAmountInWords}}</p>
            </div>
            
            {{{bankDetails}}}
            
          </div>
          <div class="footer">
            {{{footer}}}
            <p>If you have any questions, contact us at {{companyEmail}}</p>
          </div>
        </div>
      </body>
    </html>
    `,
};

const quotationTemplate = `
<div id="quotation-content">
<!DOCTYPE html>
<html>
<head>
    <title>Quotation {{quotationCode}}</title>
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <style>
      @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap');
      body { font-family: 'Inter', sans-serif; background-color: #ffffff; margin: 0; padding: 0; color: #111827; -webkit-font-smoothing: antialiased; -moz-osx-font-smoothing: grayscale;}
      .page-wrapper { display: flex; justify-content: center; align-items: flex-start; }
      .page {
          width: 100%;
          max-width: 800px;
          min-height: 297mm;
          padding: 2.5rem;
          background: white;
          box-sizing: border-box;
      }
      .header { display: flex; justify-content: space-between; align-items: flex-start; padding-bottom: 20px; border-bottom: 4px solid #29ABE2; }
      .company-info p { margin: 0; font-size: 10pt; color: #4a5568; }
      .company-info h1 { margin: 0 0 10px 0; font-size: 18pt; color: #1a202c;}
      .quote-details { text-align: right; }
      .quote-details h2 { margin: 0; font-size: 24pt; font-weight: bold; color: #29ABE2; letter-spacing: -1px; }
      .quote-details p { margin: 2px 0; font-size: 10pt; color: #4a5568;}
      .addresses { display: flex; flex-direction: row; justify-content: space-between; margin-top: 20px; gap: 1rem; }
      .address-box { width: 48%; }
      .address-box h3 { font-size: 10pt; color: #a0aec0; text-transform: uppercase; letter-spacing: 1px; margin: 0 0 10px 0; border-bottom: 1px solid #e2e8f0; padding-bottom: 5px; }
      .address-box p { margin: 2px 0; font-size: 10pt; color: #2d3741; }
      .items-table { width: 100%; border-collapse: collapse; margin-top: 30px; }
      .items-table th { background-color: #f1f5f9; color: #475569; font-size: 9pt; text-transform: uppercase; text-align: left; padding: 10px 8px; border-bottom: 2px solid #e2e8f0; }
      .items-table td { padding: 10px 8px; border-bottom: 1px solid #e2e8f0; font-size: 10pt; }
      .items-table tbody tr:nth-child(even) { background-color: #f8fafc; }
      .text-right { text-align: right; }
      .totals { display: flex; justify-content: flex-end; margin-top: 20px; }
      .totals table { width: 50%; }
      .totals td { padding: 8px; font-size: 10pt; }
      .totals .grand-total { font-size: 14pt; font-weight: bold; color: #29ABE2; }
      .terms { margin-top: 30px; font-size: 9pt; color: #4a5568; border-top: 1px solid #e2e8f0; padding-top: 15px; }
      .footer { margin-top: 40px; text-align: center; font-size: 9pt; color: #a0aec0; border-top: 1px solid #e2e8f0; padding-top: 20px; }
      @media (max-width: 600px) {
        .page { padding: 1.5rem; }
        .header { flex-direction: column; gap: 1rem; align-items: flex-start; }
        .quote-details { text-align: left; }
        .addresses { flex-direction: column; }
        .address-box { width: 100%; }
        .totals table { width: 100%; }
      }
    </style>
</head>
<body>
    <div class="page-wrapper">
        <div class="page">
            <div class="header">
                <div class="company-info">
                    {{#if companyLogoUrl}}
                        <img src="{{companyLogoUrl}}" alt="Logo" style="height: 50px; margin-bottom: 20px;">
                    {{else}}
                        <h1>{{companyName}}</h1>
                    {{/if}}
                    <p>{{companyAddress}}</p>
                    <p>Email: {{companyEmail}} | Phone: {{companyPhone}}</p>
                    <p>Website: {{companyWebsite}}</p>
                </div>
                <div class="quote-details">
                    <h2>QUOTATION</h2>
                    <p><strong>Quotation #:</strong> {{quotationCode}}</p>
                    <p><strong>Date:</strong> {{formatDate lastUpdated}}</p>
                    <p><strong>Valid Until:</strong> {{data.quoteValidity}}</p>
                </div>
            </div>
            <div class="addresses">
                <div class="address-box">
                    <h3>Bill To</h3>
                    <p><strong>{{lead.name}}</strong></p>
                    <p>{{lead.contactPerson}}</p>
                    <p>{{lead.country}}</p>
                    <p>{{lead.email}}</p>
                </div>
            </div>

            <table class="items-table">
                <thead>
                    <tr>
                        <th>Item Description</th>
                        <th class="text-right">Qty</th>
                        <th class="text-right">Unit Price</th>
                        <th class="text-right">Total</th>
                    </tr>
                </thead>
                <tbody>
                    {{#each data.items}}
                    <tr>
                        <td>
                            <p style="font-weight: 600; color: #1e293b;">{{this.description}}</p>
                            <p style="font-size: 9pt; color: #64748b;">Code: {{this.itemCode}} | HS: {{this.hsCode}}</p>
                        </td>
                        <td class="text-right">{{this.quantity}} {{this.uom}}</td>
                        <td class="text-right">{{formatCurrency this.unitPrice ../data.currency}}</td>
                        <td class="text-right">{{formatCurrency this.totalPrice ../data.currency}}</td>
                    </tr>
                    {{/each}}
                </tbody>
            </table>

            <div class="totals">
                <table>
                    <tr>
                        <td>Items Subtotal</td>
                        <td class="text-right">{{formatCurrency data.itemsSubTotal data.currency}}</td>
                    </tr>
                    {{#each data.additionalExpenses}}
                    <tr>
                        <td>{{this.name}}</td>
                        <td class="text-right">{{formatCurrency this.value ../data.currency}}</td>
                    </tr>
                    {{/each}}
                    <tr>
                        <td>Subtotal</td>
                        <td class="text-right">{{formatCurrency data.subTotal data.currency}}</td>
                    </tr>
                    {{#if data.discountAmount}}
                    <tr>
                        <td>Discount ({{data.discountPercentage}}%)</td>
                        <td class="text-right" style="color: #ef4444;">-{{formatCurrency data.discountAmount data.currency}}</td>
                    </tr>
                    {{/if}}
                    <tr style="border-top: 2px solid #e2e8f0;">
                        <td class="grand-total">NET TOTAL</td>
                        <td class="grand-total text-right">{{formatCurrency data.netTotal data.currency}}</td>
                    </tr>
                </table>
            </div>

            <div class="terms">
                <p><strong>Amount in Words:</strong> {{totalAmountInWords}}</p>
                <p><strong>Payment Terms:</strong> {{data.paymentTerm}}{{#if data.installmentDetails}} - {{data.installmentDetails}}{{/if}}</p>
                <p><strong>Delivery Terms:</strong> {{data.deliveryTerm}} via {{data.deliveryMethod}} from {{data.portOfLoading}} to {{data.portOfDischarge}}</p>
                {{#if data.remarks}}<p><strong>Remarks:</strong> {{data.remarks}}</p>{{/if}}
            </div>

            <div class="footer">
                <p>Thank you for your business! If you have any questions, please contact us.</p>
                <p>Powered by ExportFlow</p>
            </div>
        </div>
    </div>
</body>
</html>
</div>
`;


export const getTemplate = async (docType: 'Commercial Invoice' | 'Packing List' | 'Certificate of Origin' | 'Letter of Credit Form' | 'Guarantee Letter' | 'Proforma Invoice', bankDetails?: BankDetails) => {
    let templateString = templates[docType];
    if (!templateString) {
        throw new Error(`Template for document type "${docType}" not found.`);
    }

    if (docType === 'Proforma Invoice') {
        const bankHtml = getBankDetailsHtml(bankDetails);
        templateString = templateString.replace('{{{bankDetails}}}', bankHtml);
    }

    return { docType, template: templateString };
}

export const getQuotationTemplate = async () => {
    return { docType: 'Quotation', template: quotationTemplate };
}

// New robust Handlebars rendering function
export function renderQuotationTemplate(templateString: string, data: any): string {
    const handlebars = Handlebars.create();

    // Register Handlebars helpers
    handlebars.registerHelper('formatCurrency', function (amount, currencyCode) {
        const numericAmount = Number(amount);
        if (isNaN(numericAmount)) {
            return new Intl.NumberFormat('en-US', { style: 'currency', currency: data.currency || data.data.currency || 'USD', minimumFractionDigits: 2 }).format(0);
        }
        
        const validCurrency = typeof currencyCode === 'string' ? currencyCode : data.currency || data.data.currency || 'USD';
        
        return new Intl.NumberFormat('en-US', {
            style: 'currency',
            currency: validCurrency,
            minimumFractionDigits: 2,
        }).format(numericAmount);
    });

    handlebars.registerHelper('formatDate', function (dateString) {
        if (!dateString) return '';
        try {
            return new Date(dateString).toLocaleDateString('en-GB', {
                day: '2-digit',
                month: '2-digit',
                year: 'numeric',
            });
        } catch (e) {
            return dateString;
        }
    });
    
    handlebars.registerHelper('formatNumber', function(value) {
      const num = Number(value);
      if (isNaN(num)) return '0.00';
      return num.toFixed(2);
    });

    const compiledTemplate = handlebars.compile(templateString);
    return compiledTemplate(data);
}

export const getTemplatesForBundle = async (bundleType: string) => {
    const docTypes: ('Commercial Invoice' | 'Packing List' | 'Certificate of Origin' | 'Letter of Credit Form' | 'Guarantee Letter' | 'Proforma Invoice')[] = [];
    switch(bundleType) {
        case 'Export':
            docTypes.push('Commercial Invoice', 'Packing List', 'Certificate of Origin');
            break;
        case 'LC Payment':
            docTypes.push('Commercial Invoice', 'Letter of Credit Form');
            break;
        case 'Clearance':
            docTypes.push('Commercial Invoice', 'Packing List', 'Guarantee Letter');
            break;
    }
    
    const templatePromises = docTypes.map(docType => getTemplate(docType));
    return Promise.all(templatePromises);
}

export const addBankAccount = async (bankDetails: Omit<BankDetails, 'id'>): Promise<BankDetails> => {
    const settings = await getCompanySettings();
    const newAccount: BankDetails = {
        id: `bank-${generateId(15)}`,
        ...bankDetails
    };
    settings.bankAccounts.push(newAccount);
    await updateCompanySettings(settings);
    return newAccount;
}

export const updateBankAccount = async (bankDetails: BankDetails): Promise<BankDetails | null> => {
    const settings = await getCompanySettings();
    const accountIndex = settings.bankAccounts.findIndex(acc => acc.id === bankDetails.id);
    if (accountIndex === -1) return null;
    
    settings.bankAccounts[accountIndex] = bankDetails;
    await updateCompanySettings(settings);
    return settings.bankAccounts[accountIndex];
}

export const getUsers = async (): Promise<UserForList[]> => {
    return db.query.users.findMany({
        columns: {
            id: true,
            username: true,
            role: true,
            displayName: true,
            email: true,
        },
        orderBy: [asc(schema.users.role), asc(schema.users.username)],
    });
};

export const getUserById = async (userId: string): Promise<UserForList | undefined> => {
    return db.query.users.findFirst({
        where: eq(schema.users.id, userId),
        columns: {
            id: true,
            username: true,
            role: true,
            displayName: true,
            email: true,
        }
    });
};

export const updateUser = async (userId: string, data: Partial<{ role: 'admin' | 'officer'; displayName: string; email: string | null; }>): Promise<void> => {
    await db.update(schema.users)
      .set(data)
      .where(eq(schema.users.id, userId));
}

export const addUser = async (userData: NewUser): Promise<void> => {
    const existingUser = await db.query.users.findFirst({
        where: eq(schema.users.username, userData.username),
    });
    if (existingUser) {
        throw new Error("Username already taken.");
    }
    const hashedPassword = await hashPassword(userData.password);
    const userId = generateId(15);
    await db.insert(schema.users).values({
        id: userId,
        username: userData.username,
        displayName: userData.displayName,
        email: userData.email,
        hashedPassword,
        role: userData.role,
    });
}

export const deleteUser = async (userId: string): Promise<void> => {
    await db.delete(schema.users).where(eq(schema.users.id, userId));
}


// HS Code Functions
export const getHsCodes = async (): Promise<HsCode[]> => {
    return db.query.hsCodes.findMany({ orderBy: [asc(schema.hsCodes.code)] });
}

export const getHsCodeByCode = async (code: string): Promise<HsCode | undefined> => {
    return db.query.hsCodes.findFirst({ where: eq(schema.hsCodes.code, code) });
};

export const addHsCode = async (data: Omit<HsCode, 'id'>): Promise<HsCode> => {
    const id = `hscode_${generateId(15)}`;
    const newHsCode = { id, ...data };
    await db.insert(schema.hsCodes).values(newHsCode);
    return newHsCode;
};

export const updateHsCode = async (id: string, data: Omit<HsCode, 'id'>): Promise<HsCode | null> => {
    const result = await db.update(schema.hsCodes).set(data).where(eq(schema.hsCodes.id, id)).returning();
    return result[0] || null;
};

export const deleteHsCode = async (id: string): Promise<boolean> => {
    const result = await db.delete(schema.hsCodes).where(eq(schema.hsCodes.id, id));
    return result.changes > 0;
};

// Payment Letter Functions
export const getPaymentLetters = async (): Promise<PaymentLetterWithDetails[]> => {
    return db.query.paymentLetters.findMany({
        with: {
            beneficiaries: true,
            order: {
                columns: {
                    orderCode: true,
                }
            }
        },
        orderBy: [desc(schema.paymentLetters.id)]
    });
};

export async function getPaymentLetterByIdWithCompany(id: number): Promise<PaymentLetterWithDetails | undefined> {
    const settings = await getCompanySettings();
    const letter = await db.query.paymentLetters.findFirst({
        where: eq(schema.paymentLetters.id, id),
        with: {
            beneficiaries: true,
            order: {
                columns: {
                    orderCode: true,
                }
            }
        },
    });
    if (!letter) return undefined;

    // Manually attach company profile for printing
    const companyProfile = settings.companyProfiles[letter.company as CompanyKey];
    (letter as any).companyProfile = companyProfile;

    return letter as PaymentLetterWithDetails;
};

export const savePaymentLetter = async (
    letter: Omit<PaymentLetter, 'id' | 'beneficiaries'> & { id?: number, beneficiaries: (Omit<PaymentBeneficiary, 'id'|'paymentLetterId'> & {id?: number})[]}
  ): Promise<PaymentLetterWithDetails> => {
    const { beneficiaries, ...letterData } = letter;
  
    return db.transaction(async (tx) => {
      let letterId: number;
  
      if (letterData.id) {
        // Update existing letter
        letterId = letterData.id;
        await tx.update(schema.paymentLetters).set(letterData).where(eq(schema.paymentLetters.id, letterId));
      } else {
        // Insert new letter
        const [insertedLetter] = await tx.insert(schema.paymentLetters).values(letterData).returning({ id: schema.paymentLetters.id });
        letterId = insertedLetter.id;
      }
  
      // Sync beneficiaries
      const existingBeneficiaries = await tx.query.paymentBeneficiaries.findMany({ where: eq(schema.paymentBeneficiaries.paymentLetterId, letterId) });
      const beneficiariesToUpdate = beneficiaries.filter(b => b.id);
      const beneficiaryIdsToKeep = beneficiariesToUpdate.map(b => b.id!);
      const beneficiariesToInsert = beneficiaries.filter(b => !b.id);
      const beneficiaryIdsToDelete = existingBeneficiaries
        .filter(eb => !beneficiaryIdsToKeep.includes(eb.id))
        .map(b => b.id);
  
      if (beneficiaryIdsToDelete.length > 0) {
        await tx.delete(schema.paymentBeneficiaries).where(and(
          eq(schema.paymentBeneficiaries.paymentLetterId, letterId),
          inArray(schema.paymentBeneficiaries.id, beneficiaryIdsToDelete)
        ));
      }
  
      for (const b of beneficiariesToUpdate) {
        await tx.update(schema.paymentBeneficiaries).set(b).where(eq(schema.paymentBeneficiaries.id, b.id!));
      }
  
      if (beneficiariesToInsert.length > 0) {
        await tx.insert(schema.paymentBeneficiaries).values(beneficiariesToInsert.map(b => ({ ...b, paymentLetterId: letterId })));
      }
  
      // Fetch the final result to return
      const finalResult = await getPaymentLetterByIdWithCompany(letterId);
  
      if (!finalResult) throw new Error("Could not retrieve saved payment letter.");
      
      return finalResult;
    });
  };

export const deletePaymentLetter = async (id: number): Promise<boolean> => {
    const result = await db.delete(schema.paymentLetters).where(eq(schema.paymentLetters.id, id));
    return result.changes > 0;
};

// Sharable Quotation Functions
const getExpiryDate = (validityString?: string): Date => {
    const now = new Date();
    // Default to 10 days if no validity string is provided
    if (!validityString) return dateAddDays(now, 10); 
    
    const match = validityString.match(/(\d+)\s*(day|week|month)s?/i);
    if (match) {
        const value = parseInt(match[1], 10);
        const unit = match[2].toLowerCase() as 'day' | 'week' | 'month';
        // Add the validity period, then add the 10-day grace period for the link
        const validityEndDate = add(now, { [`${unit}s`]: value } as any); // Type assertion needed for dynamic key
        return dateAddDays(validityEndDate, 10);
    }

    // Attempt to parse a specific date
    try {
        const specificDate = parseISO(validityString);
        if (!isNaN(specificDate.getTime())) {
            // Add the 10-day grace period
            return dateAddDays(specificDate, 10);
        }
    } catch (e) {}

    // Fallback if parsing fails
    return dateAddDays(now, 10);
};

export const createSharableQuotation = async (orderId: string, validity?: string): Promise<schema.SharableQuotation> => {
    const expiresAt = getExpiryDate(validity);
    const newLink: schema.SharableQuotation = {
        id: `q_${generateId(24)}`,
        orderId: orderId,
        createdAt: new Date(),
        expiresAt: expiresAt
    };
    
    // Use onConflictDoUpdate to avoid creating duplicate links for the same order
    const [result] = await db.insert(schema.sharableQuotations)
        .values(newLink)
        .onConflictDoUpdate({ 
            target: schema.sharableQuotations.orderId, 
            set: { id: newLink.id, expiresAt: newLink.expiresAt } 
        })
        .returning();

    return result;
};


export const getPublicQuotation = async (token: string): Promise<(schema.SharableQuotation & { order: ExportOrderWithClient }) | undefined> => {
    const link = await db.query.sharableQuotations.findFirst({
        where: eq(schema.sharableQuotations.id, token)
    });
    
    if (!link) return undefined;

    // Check for expiry server-side
    if (new Date() > new Date(link.expiresAt)) {
        // Optionally, we could delete expired links here
        await db.delete(schema.sharableQuotations).where(eq(schema.sharableQuotations.id, token));
        return undefined;
    }

    const order = await getOrderById(link.orderId);
    if (!order) return undefined;

    return { ...link, order };
}

export async function convertQuotationToOrder(quotationId: string): Promise<{ success: boolean; orderId?: string; message: string }> {
    return db.transaction(async (tx) => {
        const quotation = await tx.query.quotations.findFirst({
            where: eq(schema.quotations.id, quotationId),
            with: { lead: true },
        });

        if (!quotation) {
            throw new Error("Quotation not found.");
        }

        const { lead } = quotation;

        if (!lead) {
            throw new Error("Lead associated with the quotation not found.");
        }
        
        let client: Client | undefined;
        
        const idValue = lead.identificationValue?.trim();
        if (idValue) {
             client = await tx.query.clients.findFirst({
                where: and(
                    eq(schema.clients.identificationType, lead.identificationType!),
                    eq(schema.clients.identificationValue, idValue)
                )
            });
        }
        
        if (!client) {
             client = await tx.query.clients.findFirst({ where: eq(schema.clients.name, lead.name) });
        }

        if (!client) {
            // Only create a new client if one doesn't exist
            const newClientData = {
                id: `client_${generateId(15)}`,
                name: lead.name,
                contactPerson: lead.contactPerson,
                email: lead.email,
                country: lead.country,
                identificationType: lead.identificationType,
                identificationValue: lead.identificationValue,
                aka: '',
            };
            const [newClient] = await tx.insert(schema.clients).values(newClientData).returning();
            client = newClient;
        }

        // 2. Create the new ExportOrder
        const newOrderId = generateId(15);
        const expoOrdersCountResult = await tx.select({ count: sql<number>`count(*)` }).from(schema.exportOrders).where(sql`${schema.exportOrders.orderCode} like 'EXP%'`);
        const orderCode = `EXP${(expoOrdersCountResult[0].count + 1).toString().padStart(3, '0')}`;

        const settings = await getCompanySettings();
        
        const dataFromQuote = quotation.data as QuotationData;

        const newOrderData: ExportOrder = {
            id: newOrderId,
            orderCode: orderCode,
            clientId: client.id,
            company: dataFromQuote.company || 'Makka',
            status: 'Confirmed',
            lastUpdated: format(new Date(), 'yyyy-MM-dd'),
            version: 1,
            destinationCountry: lead.country,
            goodsType: dataFromQuote.goodsType || 'General Goods',
            archiveReason: null,
            quotationId: quotation.id,
            data: {
                ...(() => {
                    // Enrich with computed fields if missing
                    const enriched: any = { ...dataFromQuote };
                    const items = enriched.items || [];
                    if (items.length > 0) {
                        if (!enriched.hsCodes) {
                            const hsSet = new Set(
                                items.map((i: any) => (i.hsCode || '').trim()).filter(Boolean)
                            );
                            if (hsSet.size > 0) enriched.hsCodes = Array.from(hsSet).join(', ');
                        }
                        if (!enriched.countryOfOrigin) {
                            const originSet = new Set(
                                items.map((i: any) => (i.countryOfOrigin || '').trim()).filter(Boolean)
                            );
                            if (originSet.size === 1) enriched.countryOfOrigin = Array.from(originSet)[0];
                        }
                    }
                    return enriched;
                })(),
                clientName: client.name,
                clientAddress: client.country,
                clientEmail: client.email,
                contactPerson: client.contactPerson,
                packingListNumber: '',
                invoiceDate: format(new Date(), 'yyyy-MM-dd'),
                bankAccountId: (settings.bankAccounts && settings.bankAccounts.length > 0) ? settings.bankAccounts[0].id : '',
                orderCreationDate: format(new Date(), 'yyyy-MM-dd HH:mm:ss'),
                quotationDate: quotation.lastUpdated,
                confirmationDate: new Date().toISOString(),
                exportType: 'EGY Origin', // Default value, should be part of quote
            },
        };

        await tx.insert(schema.exportOrders).values(newOrderData);

        // 3. Update the quotation status to 'Converted'
        await tx.update(schema.quotations).set({ status: 'Converted' }).where(eq(schema.quotations.id, quotationId));

        return { success: true, orderId: newOrderId, message: 'Quotation converted successfully.' };
    });
}
