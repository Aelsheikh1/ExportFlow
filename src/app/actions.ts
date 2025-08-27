
"use server";

import { revalidatePath } from "next/cache";
import { assessOrder, AssessOrderInput } from "@/ai/flows/assess-order-flow";
import { analyzeRisk } from "@/ai/flows/analyze-risk-flow";
import { analyzeData } from "@/ai/flows/analyze-data-flow";
import { 
    getOrderById, getTemplatesForBundle, addClient, editClient, getTemplate, getCompanySettings, 
    updateUser, addBankAccount, updateBankAccount, archiveExportOrder, getExportOrders, 
    getHsCodeByCode, getHsCodes, addHsCode, updateHsCode, deleteHsCode, updateOrder, 
    getQuotationTemplate, deleteGeneratedDocument, getClients, deleteUploadedDocument, 
    getPaymentLetters, savePaymentLetter, deletePaymentLetter, getUserById, deleteClient, 
    createSharableQuotation, getPublicQuotation, renderQuotationTemplate, getUploadedDocumentById, 
    getClientById, addGeneratedDocument, addClientDocument, addUser as addUserToDb, deleteUser as deleteUserFromDb, 
    updateCompanySettings, addUploadedDocument, getLeads, addLead, updateLead, deleteLead, addQuotation, 
    getQuotationById,
    deleteQuotation as deleteQuotationFromDb,
    getPaymentLetterByIdWithCompany, 
    convertQuotationToOrder as convertQuotationToOrderDb 
} from "@/lib/data";
import { sendEmail } from "@/lib/email";
import type { BundleType, GenerationOptions, GeneratedDocument, Client, ClientDocument, ExportOrderWithClient, NewExportOrderData, CompanySettings, BankDetails, ExportOrderForList, HsCode, ExportOrderData, OrderItem, AnalyzeDataOutput, PaymentLetter, PaymentBeneficiary, PaymentLetterWithDetails, ExportOrder, UserForList, SharableQuotation, NewUser, CompanyKey, CompanyProfile, Lead, Quotation, QuotationData, QuotationWithLead, CalendarEvent } from "@/lib/types";
import { format } from "date-fns";
import { validateRequest, validateRequestAction } from "@/lib/auth/validate";
import { lucia } from "@/lib/auth/lucia";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { toWords } from 'number-to-words';
import * as schema from '@/lib/db/schema';
import { db } from '@/lib/db';
import { randomBytes } from 'crypto';
import { sql, eq } from 'drizzle-orm';
import type { Message } from '@/components/qonsol-chat';
import { getOrderSteps } from '@/components/digital-twin/timeline-logic';
import { hashPassword } from "@/lib/auth/utils";

const generateId = (length: number): string => {
    return randomBytes(Math.ceil(length / 2)).toString("hex").slice(0, length);
}

// Optimized variant: fetch a single entity by id to avoid client-side mismatch
export async function getNewQuotationInitByIdAction(params: { leadId?: string; clientId?: string }): Promise<{ settings: CompanySettings; entity: Lead | Client | null; entityType: 'lead' | 'client' | null }> {
    // Ensure settings
    let settings: CompanySettings;
    try {
        settings = await getCompanySettings();
    } catch {
        const defaultCompanySettings: CompanySettings = {
            companyProfiles: {
                Makka: { name: 'Makka', address: '2 Ahmed Mostafa St., Salah Salem, Cairo, Egypt', phone: 'N/A', email: 'contact@makka.com', website: 'www.makka.com', logoUrl: '' },
                MIG: { name: 'MIG', address: '2 Ahmed Mostafa St., Salah Salem, Cairo, Egypt', phone: 'N/A', email: 'contact@mig.com', website: 'www.mig.com', logoUrl: '' },
                Fibcoglobal: { name: 'Fibco Global', address: 'Dubai, UAE', phone: 'N/A', email: 'contact@fibco.com', website: 'www.fibco.com', logoUrl: '' },
            },
            defaultHeader: '',
            defaultFooter: '',
            bankAccounts: [],
            paymentTerms: ['CASH IN ADVANCE', 'CAD', 'LC AT SIGHT', '30 DAYS CREDIT', '60 DAYS CREDIT', '90 DAYS CREDIT', '120 DAYS CREDIT', '150 DAYS CREDIT', '180 DAYS CREDIT', 'DIRECT SALE', 'INSTALLMENTS', 'BEFORE SHIPPING', 'DEFFERED', 'FOC'],
            deliveryTerms: ['AIR EXPRESS', 'AIR FRIEGHT', 'CFR', 'CIF', 'CIP', 'CPT', 'DAP', 'DAT', 'DDP', 'DDU', 'EXW', 'FAS', 'FCA', 'FOB'],
            deliveryMethods: ['Sea', 'Air Express', 'Air Cargo', 'Inland'],
            currencies: ['USD', 'EUR', 'EGP'],
            uomOptions: ['MC', 'Roll', 'Kg', 'Kit', 'PC', 'Pallet'],
            expenseTypes: ['Insurance', 'Packaging', 'Freight', 'Customs Clearance', 'Documents & Legalization'],
            kpiSettings: {
                creationToQuotation: 1, quotationToConfirmation: 5, confirmationToPI: 1, piToPayment: 7, paymentToSO: 1,
                soToLegalSubmission: 2, legalSubmissionToCompletion: 5, legalCompletionToDocsSent: 1, soToOutOfProduction: 10,
                outOfProductionToPickupBooking: 1, pickupBookingToActualPickup: 2, actualPickupToArrivalAtPOL: 1,
                arrivalAtPOLToNafeza: 1, nafezaToOnBoard: 3, onBoardToETD: 1, etdToETA: 15, etaToDocsToBroker: 1,
                docsToBrokerToCertOpening: 1, certOpeningToInspection: 2, inspectionToCustomsCleared: 1,
                customsClearedToSettlementReceived: 2, settlementToForm13Received: 1, form13ReceivedToSentToAccounting: 1, totalCycleTime: 60,
            }
        };
        settings = await updateCompanySettings(defaultCompanySettings);
    }

    let entity: Lead | Client | null = null;
    let entityType: 'lead' | 'client' | null = null;
    if (params.leadId) {
        entity = await db.query.leads.findFirst({ where: eq(schema.leads.id, params.leadId) }) as Lead | null;
        entityType = 'lead';
    } else if (params.clientId) {
        const found = await db.query.clients.findFirst({ where: eq(schema.clients.id, params.clientId) });
        entity = (found || null) as Client | null;
        entityType = 'client';
    }

    return { settings, entity, entityType };
}

// In-memory store for custom calendar events for this demo
let customCalendarEvents: CalendarEvent[] = [];

export async function getCalendarEventsAction(): Promise<CalendarEvent[]> {
    const orders = await getExportOrders();
    const orderEvents = orders.flatMap(order => {
        const eventsList: CalendarEvent[] = [];
        const addEvent = (date: string | undefined, title: string) => {
            if (date) {
                eventsList.push({
                    id: `order_event_${order.id}_${title.replace(/\s/g, '')}`,
                    title: `${order.orderCode} - ${title}`,
                    start: new Date(date),
                    allDay: true,
                    backgroundColor: '#16a34a',
                    borderColor: '#16a34a',
                    extendedProps: {
                        orderId: order.id,
                        type: 'order'
                    }
                });
            }
        }
        addEvent(order.data.shippedDate, 'Shipped (ETD)');
        addEvent(order.data.arrivalDate, 'Arrived (ETA)');
        addEvent(order.data.legalizationCompletionDate, 'Legalization Complete');
        addEvent(order.data.pickupBookingDate, 'Pickup Booked');
        addEvent(order.data.actualPickupDate, 'Actual Pickup');
        addEvent(order.data.customsClearedDate, 'Customs Cleared');
        return eventsList;
    });
    return [...orderEvents, ...customCalendarEvents];
}

export async function addOrUpdateCalendarEventAction(event: CalendarEvent): Promise<{ success: boolean; event?: CalendarEvent }> {
    if (event.id && !event.id.startsWith('order_event')) { // It's an update to a custom event
        const index = customCalendarEvents.findIndex(e => e.id === event.id);
        if (index > -1) {
            customCalendarEvents[index] = event;
            revalidatePath('/calendar');
            revalidatePath('/export-logistics');
            return { success: true, event: customCalendarEvents[index] };
        }
    }
    // It's a new event
    const newEvent: CalendarEvent = {
        ...event,
        id: `custom_event_${generateId(15)}`,
    };
    customCalendarEvents.push(newEvent);
    revalidatePath('/calendar');
    revalidatePath('/export-logistics');
    return { success: true, event: newEvent };
}

export async function deleteCalendarEventAction(eventId: string): Promise<{ success: boolean }> {
    const index = customCalendarEvents.findIndex(e => e.id === eventId);
    if (index > -1) {
        customCalendarEvents.splice(index, 1);
        revalidatePath('/calendar');
        revalidatePath('/export-logistics');
        return { success: true };
    }
    return { success: false };
}


export async function getPaymentLetterById(id: number) {
    return getPaymentLetterByIdWithCompany(id);
}

export async function convertQuotationToOrder(quotationId: string) {
    try {
        return await convertQuotationToOrderDb(quotationId);
    } catch (e: any) {
        return { success: false, message: e.message || "An unknown error occurred during conversion." };
    }
}

export async function sendEmailAction({
    to,
    subject,
    htmlBody,
    attachments,
  }: {
    to?: string;
    subject: string;
    htmlBody: string;
    attachments?: { filename: string; content: string; encoding: 'base64' }[];
  }): Promise<{ success: boolean; message: string }> {
    try {
      const { user } = await validateRequestAction();
      if (!user) {
        return { success: false, message: 'Authentication failed.' };
      }
      const settings = await getCompanySettings();
      const fromEmail = settings.fromEmail;
      if (!fromEmail) {
        return { success: false, message: 'Sender email is not configured in settings.' };
      }
  
      let recipient = to;
      // If 'to' is not provided, send to the legal affairs email
      if (!recipient) {
        recipient = settings.legalAffairsEmail;
        if (!recipient) {
          return { success: false, message: 'Recipient email is not configured in settings.' };
        }
      }
      
      const emailAttachments = attachments?.map(att => ({
        filename: att.filename,
        content: Buffer.from(att.content, att.encoding),
        contentType: 'application/pdf'
      }));
  
      await sendEmail({
        to: recipient,
        from: fromEmail,
        subject,
        html: htmlBody,
        attachments: emailAttachments,
      });
  
      return { success: true, message: 'Email sent successfully.' };
    } catch (error) {
      console.error('sendEmailAction failed:', error);
      const message = error instanceof Error ? error.message : 'An unexpected error occurred.';
      return { success: false, message };
    }
}

export async function generateDocumentAction(
  orderId: string,
  options: GenerationOptions
): Promise<{ success: boolean; message?: string; documents?: GeneratedDocument[] }> {
  try {
    const { user } = await validateRequest();
    if (!user) {
        return { success: false, message: "Authentication failed. Please log in." };
    }

    const exportOrder = await getOrderById(orderId);
    if (!exportOrder) {
      throw new Error("Order not found");
    }

    const templates = await getTemplatesForBundle(options.bundleType);
    const generatedDocs: GeneratedDocument[] = [];

    for (const doc of templates) {
      let newDoc: GeneratedDocument;
      try {
        const filledTemplate = renderQuotationTemplate(doc.template, exportOrder.data);

        const revNumber = (exportOrder.generatedDocuments.filter(d => d.docType === doc.docType).length) + 1;
        const revSuffix = revNumber > 1 ? `_REV${revNumber}` : '';
        
        const fileName = `${doc.docType.replace(/ /g, "")} - ${exportOrder.orderCode} - ${exportOrder.client?.aka || exportOrder.clientName}${revSuffix}.pdf`;

        newDoc = {
          fileName,
          docType: doc.docType,
          content: filledTemplate,
          versionType: options.versionType,
        };
      } catch (error) {
        console.error(`Failed to generate document: ${doc.docType}`, error);
        newDoc = {
          fileName: 'Error.pdf',
          docType: doc.docType,
          content: `<p>Error generating document. Please try again.</p>`,
          versionType: options.versionType,
        };
      }
      await addGeneratedDocument(orderId, newDoc);
      generatedDocs.push(newDoc);
    }
    revalidatePath(`/export-orders/${orderId}`, 'page');
    return { success: true, documents: generatedDocs };
  } catch (error) {
      const message = error instanceof Error ? error.message : "An unexpected error occurred.";
      console.error("generateDocumentAction failed:", message);
      return { success: false, message };
  }
}

export async function generateQuotationPreviewAction(
    quotationIdOrLeadId: string,
    dataForGen: Partial<QuotationData>
  ): Promise<{ success: boolean; message?: string; document?: GeneratedDocument; }> {
    try {
        const settings = await getCompanySettings();
        const companyKey = dataForGen.company || 'Makka';
        const companyProfile = settings.companyProfiles[companyKey]; 

        let fullData: any;
        let clientAka: string;
        let quotationCode: string;
        
        const isNewQuote = quotationIdOrLeadId.startsWith('temp_');

        // Enrich passed data with computed fields if missing
        const enrichedData: Partial<QuotationData> = { ...dataForGen };
        if (enrichedData.items && enrichedData.items.length > 0) {
            // hsCodes: unique, comma-separated
            const hsSet = new Set(
                enrichedData.items
                    .map(i => (i.hsCode || '').trim())
                    .filter(Boolean)
            );
            if (!enrichedData.hsCodes && hsSet.size > 0) {
                enrichedData.hsCodes = Array.from(hsSet).join(', ');
            }
            // countryOfOrigin: single if uniform, else leave as provided or undefined
            const originSet = new Set(
                enrichedData.items
                    .map(i => (i.countryOfOrigin || '').trim())
                    .filter(Boolean)
            );
            if (!enrichedData.countryOfOrigin) {
                if (originSet.size === 1) {
                    enrichedData.countryOfOrigin = Array.from(originSet)[0];
                }
            }
        }

        if (isNewQuote) {
            const leadId = quotationIdOrLeadId.replace('temp_', '');
            const lead = (await getLeads()).find(l => l.id === leadId);
             if (!lead) {
                throw new Error("Associated lead not found.");
            }
            clientAka = lead.name;
            quotationCode = 'PREVIEW';
            fullData = { data: enrichedData, lead: lead };
        } else {
            // Existing quotation path; if not found, fallback to order-based generation
            const existingQuotation = await getQuotationById(quotationIdOrLeadId);
            if (existingQuotation) {
                clientAka = existingQuotation.lead.name;
                quotationCode = existingQuotation.quotationCode;
                fullData = { ...existingQuotation, data: { ...existingQuotation.data, ...enrichedData } };
            } else {
                // Fallback: treat the provided id as an Export Order ID (used by order workflow screen)
                const exportOrder = await getOrderById(quotationIdOrLeadId);
                if (!exportOrder) {
                    throw new Error("Quotation or Order not found");
                }
                clientAka = exportOrder.client?.aka || exportOrder.clientName;
                quotationCode = exportOrder.orderCode;
                fullData = { data: { ...exportOrder.data, ...enrichedData } };
            }
        }

        const { template: docTemplate } = await getQuotationTemplate();
        
        const netTotal = dataForGen.netTotal || 0;
        const currency = dataForGen.currency || 'USD';
      
        const totalInWords = toWords(netTotal).toUpperCase();

        const fullDataForTemplate = {
          ...fullData,
          companyName: companyProfile.name,
          companyAddress: companyProfile.address,
          companyPhone: companyProfile.phone,
          companyEmail: companyProfile.email,
          companyWebsite: companyProfile.website,
          companyLogoUrl: companyProfile.logoUrl,
          totalAmountInWords: `${totalInWords} ${currency.toUpperCase()}`,
          lastUpdated: new Date().toISOString(),
          quotationCode: quotationCode,
        };
      
        const filledTemplate = renderQuotationTemplate(docTemplate, fullDataForTemplate);
        
        const fileName = `Quotation_${quotationCode}_${clientAka}.pdf`;
      
        const newDoc: GeneratedDocument = {
          fileName,
          docType: 'Quotation',
          content: filledTemplate,
          versionType: 'Final', 
        };
        
        return { success: true, document: newDoc };
    } catch (error) {
        const message = error instanceof Error ? error.message : "An unexpected error occurred.";
        console.error("generateQuotationPreviewAction failed:", message);
        return { success: false, message };
    }
}

export async function saveQuotationAction(
    orderId: string,
    dataForGen: Partial<ExportOrderData>,
    generatedDoc: GeneratedDocument
): Promise<{ success: boolean; message: string; }> {
    try {
        const exportOrder = await getOrderById(orderId);
        if (!exportOrder) {
          return { success: false, message: "Order not found" };
        }
        
        await addGeneratedDocument(orderId, generatedDoc);
        const netTotal = dataForGen.netTotal || 0;
        const currentData = exportOrder.data || {};
        await updateOrder(orderId, { status: 'Quoted', data: { ...currentData, ...dataForGen, totalAmount: netTotal.toFixed(2), quotationDate: new Date().toISOString() } });

        revalidatePath(`/export-orders/${orderId}`, 'page');
        revalidatePath('/export-orders');
        return { success: true, message: "Quotation saved successfully." };
    } catch (error) {
        console.error("Failed to save quotation", error);
        const message = error instanceof Error ? error.message : "An unexpected error occurred.";
        return { success: false, message };
    }
}

export async function confirmQuotationAction(orderId: string): Promise<{ success: boolean; message: string }> {
    try {
        const order = await getOrderById(orderId);
        if (!order) {
            return { success: false, message: 'Order not found.' };
        }
        // Mark the order as Confirmed with timestamp
        await updateOrder(orderId, { status: 'Confirmed', data: { ...order.data, confirmationDate: new Date().toISOString() } });

        // If this is the first confirmed quotation for the associated lead, delete the lead record
        // Conversion to client happens during quotation->order conversion; here we only remove the lead
        if (order.quotationId) {
            // Fetch the quotation to get leadId
            const quotation = await getQuotationById(order.quotationId);
            const leadId = quotation?.leadId;
            if (leadId) {
                // Count quotations for this lead that are already Confirmed (excluding this check is fine after we set status)
                const confirmedForLead = await db.query.quotations.findMany({
                    where: (q, { eq }) => eq(q.leadId, leadId),
                });
                const confirmedCount = confirmedForLead.filter(q => q.status === 'Confirmed').length;
                if (confirmedCount <= 1) { // This is the first (or only) confirmed quotation
                    try {
                        // Delete the lead. Due to FK: quotations.leadId onDelete cascade, related quotations are removed.
                        // export_orders.quotation_id onDelete set null ensures orders remain intact.
                        await deleteLead(leadId);
                    } catch (e) {
                        console.error('Failed to delete lead after first confirmation', e);
                        // Non-fatal; continue
                    }
                }
            }
        }
        revalidatePath(`/export-orders/${orderId}`, 'page');
        revalidatePath('/export-orders');
        return { success: true, message: 'Quotation confirmed successfully.' };
    } catch (error) {
        const message = error instanceof Error ? error.message : "An unexpected error occurred.";
        return { success: false, message };
    }
}

export async function unconfirmQuotationAction(orderId: string): Promise<{ success: boolean; message: string }> {
    try {
        await updateOrder(orderId, { status: 'Quoted' });
        revalidatePath(`/export-orders/${orderId}`, 'page');
        revalidatePath('/export-orders');
        return { success: true, message: 'Order status reverted to Quoted.' };
    } catch (error) {
        const message = error instanceof Error ? error.message : "An unexpected error occurred.";
        return { success: false, message };
    }
}

export async function generateProformaInvoicePreviewAction(
    orderId: string,
    proformaInvoiceNumber: string,
    bankAccountId: string
  ): Promise<{ success: boolean; message?: string, document?: GeneratedDocument }> {
    try {
        const exportOrder = await getOrderById(orderId);
        if (!exportOrder) {
            return { success: false, message: "Order not found" };
        }

        const settings = await getCompanySettings();
        const companyProfile = settings.companyProfiles[exportOrder.company as CompanyKey];
        const selectedBank = settings.bankAccounts.find(b => b.id === bankAccountId);
        
        if (!selectedBank) {
            return { success: false, message: "Selected bank account not found." };
        }
      
        const { template: docTemplate } = await getTemplate("Proforma Invoice", selectedBank);
        
        const netTotal = exportOrder.data?.netTotal || 0;
        const currency = exportOrder.data?.currency || 'USD';
        const totalInWords = toWords(netTotal).toUpperCase();
      
        const dataForGen = {
            ...exportOrder.data,
            proformaInvoiceNumber,
            proformaInvoiceDate: new Date().toISOString(),
            companyName: companyProfile.name,
            companyLogoUrl: companyProfile.logoUrl,
            footer: settings.defaultFooter,
            totalAmountInWords: `${totalInWords} ${currency.toUpperCase()}`,
        };

        const filledTemplate = renderQuotationTemplate(docTemplate, dataForGen);
        
        const revNumber = (exportOrder.generatedDocuments.filter(d => d.docType === 'Proforma Invoice').length) + 1;
        const revSuffix = revNumber > 1 ? `_REV${revNumber}` : '';
        const clientAka = exportOrder.client?.aka || exportOrder.clientName;
        const fileName = `PI_${proformaInvoiceNumber} - ${exportOrder.orderCode} - ${clientAka}${revSuffix}.pdf`;

        const newDoc: GeneratedDocument = {
            fileName,
            docType: 'Proforma Invoice',
            content: filledTemplate,
            versionType: 'Final', 
        };

        return { success: true, document: newDoc, message: "Proforma Invoice preview generated successfully." };

    } catch (error) {
        console.error(`Failed to generate Proforma Invoice for order: ${orderId}`, error);
        const message = error instanceof Error ? error.message : "An unexpected error occurred during PI generation.";
        return { success: false, message };
    }
}

export async function saveProformaInvoiceAction(
    orderId: string,
    proformaInvoiceNumber: string,
    bankAccountId: string,
    document: GeneratedDocument
): Promise<{ success: boolean, message: string }> {
    try {
        const exportOrder = await getOrderById(orderId);
        if (!exportOrder) {
          return { success: false, message: "Order not found" };
        }

        await addGeneratedDocument(orderId, document);
        await updateOrder(orderId, {
            status: 'PI Generated',
            data: { ...exportOrder.data, proformaInvoiceNumber, bankAccountId, proformaInvoiceDate: new Date().toISOString() }
        });
        revalidatePath(`/export-orders/${orderId}`, 'page');
        revalidatePath('/export-orders');
        return { success: true, message: "Proforma Invoice saved successfully." };
    } catch (error) {
        console.error("Failed to save PI", error);
        const message = error instanceof Error ? error.message : "An unexpected error occurred.";
        return { success: false, message };
    }
}

export async function saveSalesOrderAction(
    orderId: string,
    items: OrderItem[],
    document: GeneratedDocument
): Promise<{ success: boolean; message: string; }> {
    try {
        const existingOrder = await getOrderById(orderId);
        if (!existingOrder) {
            return { success: false, message: "Order not found" };
        }

        await addGeneratedDocument(orderId, document);

        const dataToUpdate: Partial<ExportOrderData> = { items };
        if (existingOrder.status !== 'SO Generated' && existingOrder.status !== 'Completed') {
            dataToUpdate.status = 'SO Generated';
            dataToUpdate.salesOrderDate = new Date().toISOString();
        }
        
        await updateOrder(orderId, {
            status: dataToUpdate.status || existingOrder.status,
            data: { ...existingOrder.data, ...dataToUpdate }
        });
        
        revalidatePath(`/export-orders/${orderId}`, 'page');
        revalidatePath('/export-orders');
        revalidatePath('/sales-orders');
        revalidatePath(`/export-logistics/${orderId}`, 'page');
        return { success: true, message: `Sales order ${existingOrder.status === 'SO Generated' ? 'updated' : 'saved'} successfully.` };

    } catch (error) {
        console.error("Failed to save Sales Order", error);
        const message = error instanceof Error ? error.message : "An unexpected error occurred.";
        return { success: false, message };
    }
}


export async function getReasoningAction(orderId: string, bundleType: BundleType, documentType: string) {
    // This function is now deprecated as we are not using the AI for field selection.
    // It can be removed in the future, but for now, we return a default.
    const exportOrder = await getOrderById(orderId);
    if (!exportOrder) {
        return { fieldsToInclude: [], reasoning: "Order not found." };
    }
    return {
        fieldsToInclude: Object.keys(exportOrder.data || {}),
        reasoning: "All available fields are included by default."
    }
}

export async function getHsCodeDetailsAction(hsCode: string): Promise<{ success: boolean; description?: string; message?: string }> {
    try {
        if (!hsCode) {
            return { success: false, message: "HS Code is required." };
        }

        const result = await getHsCodeByCode(hsCode);
        if (result) {
            return { success: true, description: result.arabicDescription };
        } else {
            return { success: false, message: `HS Code ${hsCode} not found in the database. Please add it via the settings page.` };
        }
    } catch (error) {
        console.error("Failed to get HS Code details from DB", error);
        return { success: false, message: "Could not retrieve HS Code information from the database." };
    }
}

export async function assessOrderAction(orderId: string): Promise<{ success: boolean; assessment?: any; message?: string }> {
    try {
        const fullOrder = await getOrderById(orderId);
        if (!fullOrder) {
            return { success: false, message: "Order not found." };
        }
        
        const assessmentInput: AssessOrderInput = {
            id: fullOrder.id,
            orderCode: fullOrder.orderCode,
            status: fullOrder.status,
            lastUpdated: fullOrder.lastUpdated,
            clientName: fullOrder.client?.name || fullOrder.clientName,
            destinationCountry: fullOrder.destinationCountry,
            goodsType: fullOrder.goodsType,
            data: fullOrder.data,
            generatedDocuments: fullOrder.generatedDocuments.map(d => ({
                fileName: d.fileName,
                docType: d.docType,
                versionType: d.versionType,
            })),
            uploadedDocuments: fullOrder.uploadedDocuments.map(d => ({
                name: d.name,
                type: d.type,
                uploadedAt: d.uploadedAt,
            }))
        };
        const assessment = await assessOrder(assessmentInput);
        return { success: true, assessment };
    } catch (error) {
        console.error("Failed to get AI assessment", error);
        const message = error instanceof Error ? error.message : `Could not get AI assessment at this time: ${error}`;
        return { success: false, message };
    }
}

export async function analyzeRiskAction(orderId: string): Promise<{ success: boolean; analysis?: any; message?: string }> {
    try {
        const exportOrder = await getOrderById(orderId);
        if (!exportOrder) {
            return { success: false, message: "Order not found" };
        }
        
        const analysisInput = {
            id: exportOrder.id,
            orderCode: exportOrder.orderCode,
            status: exportOrder.status,
            clientName: exportOrder.client?.name || exportOrder.clientName,
            destinationCountry: exportOrder.destinationCountry,
            goodsType: exportOrder.goodsType,
            data: exportOrder.data,
        };

        const analysis = await analyzeRisk(analysisInput);
        return { success: true, analysis };
    } catch (error) {
        console.error("Failed to get AI risk analysis", error);
        const message = error instanceof Error ? error.message : "Could not get AI risk analysis at this time.";
        return { success: false, message };
    }
}

export async function addLeadAction(leadData: Omit<Lead, 'id'>): Promise<{ success: boolean; lead?: Lead; message?: string; }> {
    try {
        const newLead = await addLead(leadData);
        revalidatePath("/leads", 'page');
        revalidatePath("/quotations", 'page');
        return { success: true, lead: newLead };
    } catch (error) {
        const message = error instanceof Error ? error.message : "An unexpected error occurred.";
        return { success: false, message };
    }
}

export async function updateLeadAction(leadId: string, leadData: Omit<Lead, 'id'>): Promise<{ success: boolean; lead?: Lead; message?: string; }> {
    try {
        const updatedLead = await updateLead(leadId, leadData);
        revalidatePath("/leads", 'page');
        revalidatePath("/quotations", 'page');
        return { success: true, lead: updatedLead };
    } catch (error) {
        const message = error instanceof Error ? error.message : "An unexpected error occurred.";
        return { success: false, message };
    }
}

export async function deleteLeadAction(leadId: string): Promise<{ success: boolean; message: string; }> {
    try {
        await deleteLead(leadId);
        revalidatePath("/leads", 'page');
        revalidatePath("/quotations", 'page');
        return { success: true, message: "Lead deleted successfully." };
    } catch (error) {
        const message = error instanceof Error ? error.message : "An unexpected error occurred.";
        return { success: false, message };
    }
}

export async function addQuotationAction(leadId: string, data: Partial<QuotationData>): Promise<{ success: boolean; quotation?: Quotation, message?: string }> {
    try {
        const quotation = await addQuotation(leadId, data); 
        revalidatePath('/leads', 'page');
        revalidatePath(`/quotations`, 'page');
        return { success: true, quotation };
    } catch (error) {
        const message = error instanceof Error ? error.message : "An unexpected error occurred.";
        return { success: false, message };
    }
}

export async function updateQuotationAction(id: string, data: Partial<Quotation>, cancellationReason?: string): Promise<{ success: boolean; message: string; quotation?: Quotation }> {
    try {
        const dataToSet: Partial<Quotation> = { ...data, lastUpdated: new Date().toISOString() };
        if (data.status === 'Cancelled') {
            dataToSet.cancellationReason = cancellationReason;
        }
        
        const [updatedQuotation] = await db.update(schema.quotations)
            .set(dataToSet)
            .where(eq(schema.quotations.id, id))
            .returning();
        
        if (!updatedQuotation) {
            return { success: false, message: 'Quotation not found.' };
        }

        revalidatePath(`/quotations/${id}`, 'page');
        revalidatePath(`/quotations`, 'page');
        revalidatePath('/leads', 'page');
        return { success: true, message: "Quotation updated successfully.", quotation: updatedQuotation };
    } catch(error) {
        const message = error instanceof Error ? error.message : "An unexpected error occurred.";
        return { success: false, message };
    }
}

export async function deleteQuotationAction(id: string): Promise<{ success: boolean; message: string }> {
    try {
        const success = await deleteQuotationFromDb(id);
        if (success) {
            revalidatePath('/quotations', 'page');
            revalidatePath('/leads', 'page');
            return { success: true, message: "Quotation deleted successfully." };
        } else {
            return { success: false, message: "Quotation not found or could not be deleted." };
        }
    } catch (error) {
        const message = error instanceof Error ? error.message : "An unexpected error occurred.";
        return { success: false, message };
    }
}


export async function addClientAction(clientData: Omit<Client, 'id' | 'documents'>): Promise<{ success: boolean; client?: Client; message?: string; }> {
    try {
        const newClient = await addClient(clientData);
        revalidatePath("/clients", 'page');
        return { success: true, client: newClient };
    } catch (error) {
        console.error("Failed to add client", error);
        const message = error instanceof Error ? error.message : "An unexpected error occurred.";
        return { success: false, message };
    }
}

export async function editClientAction(clientId: string, clientData: Omit<Client, 'id' | 'documents'>): Promise<{ success: boolean; client?: Client; message?: string; }> {
    try {
        const updatedClient = await editClient(clientId, clientData);
        if (!updatedClient) {
            return { success: false, message: "Client not found." };
        }
        revalidatePath("/clients", 'page');
        revalidatePath(`/clients/${clientId}`, 'page');
        return { success: true, client: updatedClient };
    } catch (error) {
        console.error("Failed to edit client", error);
        const message = error instanceof Error ? error.message : "An unexpected error occurred.";
        return { success: false, message };
    }
}

export async function deleteClientAction(clientId: string): Promise<{ success: boolean; message: string; }> {
    try {
        await deleteClient(clientId);
        revalidatePath("/clients", 'page');
        return { success: true, message: "Client deleted successfully." };
    } catch (error) {
        console.error("Failed to delete client", error);
        const message = error instanceof Error ? error.message : "An unexpected error occurred.";
        return { success: false, message };
    }
}

export async function uploadClientDocumentAction(formData: FormData): Promise<{ success: boolean; message?: string; document?: ClientDocument }> {
    try {
        const clientId = formData.get('clientId') as string;
        const file = formData.get('file') as File;
        const docType = formData.get('docType') as string;

        if (!clientId || !file || file.size === 0 || !docType) {
            return { success: false, message: 'Missing required fields. Please select a client, a file, and a document type.' };
        }

        const newDocument = await addClientDocument(clientId, file.name, docType);
        revalidatePath(`/clients/${clientId}`, 'page');
        return { success: true, message: 'Document uploaded successfully.', document: newDocument };
    } catch (error) {
        console.error("Failed to upload document", error);
        const message = error instanceof Error ? error.message : 'An unexpected error occurred during upload.';
        return { success: false, message };
    }
}

export async function uploadOrderDocumentAction(
    formData: FormData
  ): Promise<{ success: boolean; message: string; document?: UploadedDocument }> {
    try {
        const orderId = formData.get('orderId') as string;
        const file = formData.get('file') as File;
        const docType = formData.get('docType') as string;
        const updateStatus = formData.get('updateStatus') as string;

        if (!orderId || !file || file.size === 0 || !docType) {
            return { success: false, message: 'Missing required fields. Please provide a file.' };
        }

        const arrayBuffer = await file.arrayBuffer();
        const buffer = Buffer.from(arrayBuffer);
        const dataUri = `data:${file.type};base64,${buffer.toString('base64')}`;

        const newDocument = await addUploadedDocument(orderId, file.name, docType, dataUri);
        
        if (updateStatus) {
            const order = await getOrderById(orderId);
            if (!order) {
                return { success: false, message: 'Order not found.'};
            }
            const currentData = order.data || {};
            const updatedData = { ...currentData, paymentDate: new Date().toISOString() };
            await updateOrder(orderId, { status: updateStatus as any, data: updatedData });
        }
        
        revalidatePath(`/export-orders/${orderId}`);
        revalidatePath('/export-orders');
        revalidatePath(`/export-logistics/${orderId}`, 'page');
        return { success: true, message: `Successfully uploaded ${file.name}.`, document: newDocument };
    } catch (error) {
        console.error("Failed to upload document for order", error);
        const message = error instanceof Error ? error.message : 'An unexpected error occurred.';
        return { success: false, message };
    }
}

const generateExportOrderId = (length: number): string => {
    return randomBytes(Math.ceil(length / 2)).toString("hex").slice(0, length);
}

export async function addExportOrderAction(orderData: NewExportOrderData): Promise<{ success: boolean; order?: schema.ExportOrder, message?: string }> {
    try {
        const client = await getClientById(orderData.clientId);
        if (!client) {
            return { success: false, message: 'Client not found. Please ensure the client exists before creating an order.' };
        }
        const settings = await getCompanySettings();

        const newId = generateExportOrderId(15);
        const expoOrdersCountResult = await db.select({ count: sql<number>`count(*)` }).from(schema.exportOrders).where(sql`${schema.exportOrders.orderCode} like 'EXP%'`);
        const orderCode = `EXP${(expoOrdersCountResult[0].count + 1).toString().padStart(3, '0')}`;
        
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
                clientName: client.name,
                clientAka: client.aka,
                clientEmail: client.email,
                items: [],
                totalAmount: "0.00",
                company: orderData.company,
                exportType: orderData.exportType,
                destinationCountry: orderData.destinationCountry,
                goodsType: orderData.goodsType,
                bankAccountId: (settings.bankAccounts && settings.bankAccounts.length > 0) ? settings.bankAccounts[0].id : '',
                deliveryMethod: orderData.deliveryMethod,
                deliveryTerm: orderData.deliveryTerm,
                paymentTerm: orderData.paymentTerm,
                currency: orderData.currency,
                packingListNumber: '',
                invoiceDate: format(new Date(), 'yyyy-MM-dd'),
                orderCreationDate: format(new Date(), 'yyyy-MM-dd HH:mm:ss'),
            },
        };

        const [insertedOrder] = await db.insert(schema.exportOrders).values(newOrderData).returning();

        revalidatePath('/export-orders');
        revalidatePath('/digital-twin');
        return { success: true, order: insertedOrder };
    } catch (error) {
        console.error("Failed to add export order", error);
        const message = error instanceof Error ? error.message : "An unexpected error occurred.";
        return { success: false, message };
    }
}

export async function archiveExportOrderAction(orderId: string, reason: string): Promise<{ success: boolean; message?: string }> {
    try {
        await archiveExportOrder(orderId, reason);
        revalidatePath('/export-orders');
        return { success: true, message: 'Order archived successfully.' };
    } catch (error) {
        console.error("Failed to archive export order", error);
        const message = error instanceof Error ? error.message : "An unexpected error occurred.";
        return { success: false, message };
    }
}

export async function generateDocumentSampleAction(orderId: string, docType: 'Commercial Invoice' | 'Packing List' | 'Certificate of Origin', items: any[], countryOfOrigin?: string): Promise<{ success: boolean; content?: string; message?: string }> {
    try {
        const exportOrder = await getOrderById(orderId);
        if (!exportOrder) {
          return { success: false, message: "Order not found" };
        }

        const settings = await getCompanySettings();
        const companyProfile = settings.companyProfiles[exportOrder.company as CompanyKey];
        const bankDetails = settings.bankAccounts.find(b => b.id === exportOrder.data?.bankAccountId);
      
        const totalNetWeight = items.reduce((sum, item) => sum + (Number(item.netWeight) || 0), 0);
        const totalGrossWeight = items.reduce((sum, item) => sum + (Number(item.grossWeight) || 0), 0);
        const totalPackages = items.reduce((sum, item) => sum + (Number(item.quantity) || 0), 0);
        const netTotal = exportOrder.data.netTotal || 0;
        const totalAmountInWords = toWords(netTotal).toUpperCase() + ' ' + exportOrder.data.currency.toUpperCase();

        const dataToGen = {
            ...exportOrder.data,
            items,
            countryOfOrigin: countryOfOrigin || (exportOrder.data?.exportType === 'EGY Origin' ? 'Egypt' : ''),
            header: companyProfile.logoUrl ? `<img src="${companyProfile.logoUrl}" alt="Company Logo" style="height: 40px; margin-bottom: 20px;" />${settings.defaultHeader}` : settings.defaultHeader,
            footer: settings.defaultFooter,
            totalNetWeight: totalNetWeight.toFixed(2),
            totalGrossWeight: totalGrossWeight.toFixed(2),
            totalPackages,
            companyName: companyProfile.name,
            companyAddress: companyProfile.address,
            totalAmountInWords,
        };
      
        const { template } = await getTemplate(docType as any, bankDetails);
        const filledTemplate = renderQuotationTemplate(template, dataToGen);
      
        return { success: true, content: filledTemplate };
    } catch (error) {
      console.error(`Failed to generate document sample: ${docType}`, error);
      const message = error instanceof Error ? error.message : 'An unexpected error occurred';
      return { success: false, message };
    }
}

export async function saveFinalDocumentsAction(orderId: string, documents: Omit<GeneratedDocument, 'id' | 'orderId'>[]): Promise<{ success: boolean; message: string }> {
    try {
        const { user } = await validateRequestAction();
        if (!user) {
            return { success: false, message: "Authentication failed. Please log in again." };
        }
        
        const order = await getOrderById(orderId);
        if (!order) {
            return { success: false, message: "Order not found." };
        }

        for (const doc of documents) {
            await addGeneratedDocument(orderId, doc);
        }
        
        const updatedData = {
            ...order.data,
            customsClearedDate: new Date().toISOString(),
        };

        await updateOrder(orderId, { status: "Shipping", data: updatedData });
        
        revalidatePath(`/export-orders/${orderId}`, 'page');
        revalidatePath(`/digital-twin`, 'page');
        revalidatePath(`/export-orders`, 'page');
        revalidatePath(`/export-logistics/${orderId}`, 'page');
        return { success: true, message: "Final documents have been generated and saved. Order is now ready for shipping." };

    } catch (error) {
        const message = error instanceof Error ? error.message : "An unexpected error occurred while saving final documents.";
        console.error("saveFinalDocumentsAction failed:", message);
        return { success: false, message };
    }
}

export async function completeOrderAction(orderId: string): Promise<{ success: boolean; message: string }> {
    return db.transaction(async (tx) => {
        const { user } = await validateRequestAction();
        if (!user) {
            throw new Error("Authentication failed. Please log in again.");
        }
        
        const order = await tx.query.exportOrders.findFirst({
            where: eq(schema.exportOrders.id, orderId),
        });
        if (!order) {
            throw new Error("Order not found.");
        }

        const updatedData = {
            ...(order.data as ExportOrderData),
            finalDeliveryDate: new Date().toISOString(),
        };
        
        await tx.update(schema.exportOrders).set({ status: "Completed", data: updatedData }).where(eq(schema.exportOrders.id, orderId));
        
        // Also update the original quotation status to Completed
        if (order.quotationId) {
            await tx.update(schema.quotations).set({ status: 'Completed' }).where(eq(schema.quotations.id, order.quotationId));
        }
        
        revalidatePath(`/export-orders/${orderId}`, 'page');
        revalidatePath(`/digital-twin`, 'page');
        revalidatePath(`/export-orders`, 'page');
        revalidatePath(`/export-logistics/${orderId}`, 'page');
        revalidatePath('/quotations', 'page');

        return { success: true, message: "Order has been marked as completed." };

    }).catch((error) => {
        const message = error instanceof Error ? error.message : "An unexpected error occurred.";
        return { success: false, message };
    });
}


export async function updateOrderDataAction(orderId: string, data: Partial<ExportOrderData>): Promise<{ success: boolean; message: string; }> {
    try {
        const existingOrder = await getOrderById(orderId);
        if (!existingOrder) {
            return { success: false, message: "Order not found." };
        }
        
        const updatedData = { ...existingOrder.data, ...data };
        const dataToSet: Partial<ExportOrder> = { data: updatedData };
        if (data.status) {
            dataToSet.status = data.status;
        }

        await updateOrder(orderId, dataToSet);

        if (data.items) {
            for (const item of data.items) {
                if (item.hsCode && item.itemERPCode) {
                    const hsCodeEntry = await getHsCodeByCode(item.hsCode);
                    if (hsCodeEntry && !hsCodeEntry.erpCode) {
                        await updateHsCode(hsCodeEntry.id, { ...hsCodeEntry, erpCode: item.itemERPCode });
                    }
                }
            }
        }

        revalidatePath(`/export-orders/${orderId}`, 'page');
        revalidatePath(`/export-logistics/${orderId}`, 'page');
        revalidatePath('/digital-twin');
        return { success: true, message: "Order details updated successfully." };
    } catch (error) {
        console.error("Failed to update order data:", error);
        const message = error instanceof Error ? error.message : "An unexpected error occurred.";
        return { success: false, message };
    }
}

export async function deleteGeneratedDocumentAction(docId: number): Promise<{ success: boolean; message: string; }> {
    try {
        await deleteGeneratedDocument(docId);
        revalidatePath('/export-orders/.*', 'page');
        return { success: true, message: "Document deleted successfully." };
    } catch (error) {
        const message = error instanceof Error ? error.message : "An unexpected error occurred.";
        return { success: false, message };
    }
}

export async function deleteUploadedDocumentAction(docId: string): Promise<{ success: boolean; message: string; }> {
    try {
        const docToDelete = await getUploadedDocumentById(docId);
        if (!docToDelete || !docToDelete.orderId) {
            return { success: false, message: "Document not found or not associated with an order." };
        }

        await deleteUploadedDocument(docId);
        
        // Check if it was the last proof of payment
        if (docToDelete.type === 'Proof of Payment') {
            const order = await getOrderById(docToDelete.orderId);
            if (order && order.status === 'Payment Received') {
                const remainingProofs = order.uploadedDocuments.filter(doc => doc.id !== docId && doc.type === 'Proof of Payment');
                if (remainingProofs.length === 0) {
                    // Revert status to PI Generated
                    const currentData = order.data || {};
                    const { paymentDate, ...restData } = currentData;
                    await updateOrder(order.id, { status: 'PI Generated', data: restData });
                }
            }
        }

        revalidatePath(`/export-orders/${docToDelete.orderId}`, 'page');
        revalidatePath('/clients/.*', 'page');
        revalidatePath(`/export-logistics/${docToDelete.orderId}`, 'page');
        return { success: true, message: "Document deleted successfully." };
    } catch (error) {
        const message = error instanceof Error ? error.message : "An unexpected error occurred.";
        return { success: false, message };
    }
}

// Settings Actions
export async function getCompanySettingsAction(): Promise<CompanySettings | { error: string }> {
    try {
        return await getCompanySettings();
    } catch (error) {
        console.error("getCompanySettingsAction failed:", error);
        return { error: "Failed to load company settings." };
    }
}

export async function updateCompanySettingsAction(formData: FormData): Promise<{ success: boolean; message: string; }> {
    try {
        const currentSettings = await getCompanySettings();
        const newSettingsData: Partial<CompanySettings> = {};
        const companyKey = formData.get('companyKey') as CompanyKey | null;

        if (companyKey && currentSettings.companyProfiles[companyKey]) {
            // Updating a specific company profile
            const profile = currentSettings.companyProfiles[companyKey];
            const updatedProfile: CompanyProfile = {
                name: formData.get('name') as string || profile.name,
                address: formData.get('address') as string || profile.address,
                phone: formData.get('phone') as string || profile.phone,
                email: formData.get('email') as string || profile.email,
                website: formData.get('website') as string || profile.website,
                logoUrl: profile.logoUrl, // Keep existing logo URL by default
            };
            
            const logoFile = formData.get('logo') as File | null;
            if (logoFile && logoFile.size > 0) {
                const arrayBuffer = await logoFile.arrayBuffer();
                const buffer = Buffer.from(arrayBuffer);
                updatedProfile.logoUrl = `data:${logoFile.type};base64,${buffer.toString('base64')}`;
            }

            currentSettings.companyProfiles[companyKey] = updatedProfile;
            newSettingsData.companyProfiles = currentSettings.companyProfiles;

        } else if (formData.has('kpiSettings.creationToQuotation')) {
            const kpiSettings: Partial<KpiSettings> = {};
            for (const [key, value] of formData.entries()) {
                if (key.startsWith('kpiSettings.')) {
                    const kpiKey = key.replace('kpiSettings.', '') as keyof KpiSettings;
                    kpiSettings[kpiKey] = Number(value);
                }
            }
            newSettingsData.kpiSettings = { ...currentSettings.kpiSettings, ...kpiSettings };
        } else {
            // Updating global settings or dropdowns
            if (formData.has('defaultHeader')) newSettingsData.defaultHeader = formData.get('defaultHeader') as string;
            if (formData.has('defaultFooter')) newSettingsData.defaultFooter = formData.get('defaultFooter') as string;
            if (formData.has('paymentTerms')) newSettingsData.paymentTerms = (formData.get('paymentTerms') as string).split('\n').map(s => s.trim()).filter(Boolean);
            if (formData.has('deliveryTerms')) newSettingsData.deliveryTerms = (formData.get('deliveryTerms') as string).split('\n').map(s => s.trim()).filter(Boolean);
            if (formData.has('deliveryMethods')) newSettingsData.deliveryMethods = (formData.get('deliveryMethods') as string).split('\n').map(s => s.trim()).filter(Boolean);
            if (formData.has('currencies')) newSettingsData.currencies = (formData.get('currencies') as string).split('\n').map(s => s.trim()).filter(Boolean);
            if (formData.has('uomOptions')) newSettingsData.uomOptions = (formData.get('uomOptions') as string).split('\n').map(s => s.trim()).filter(Boolean);
            if (formData.has('expenseTypes')) newSettingsData.expenseTypes = (formData.get('expenseTypes') as string).split('\n').map(s => s.trim()).filter(Boolean);
            if (formData.has('fromEmail')) newSettingsData.fromEmail = formData.get('fromEmail') as string;
            if (formData.has('legalAffairsEmail')) newSettingsData.legalAffairsEmail = formData.get('legalAffairsEmail') as string;
        }
        
        await updateCompanySettings(newSettingsData);
        revalidatePath('/admin/settings', 'page',);
        revalidatePath('/admin/settings/company', 'page');
        revalidatePath('/admin/settings/dropdowns', 'page');
        revalidatePath('/admin/settings/email', 'page');
        revalidatePath('/admin/settings/kpis', 'page');
        return { success: true, message: 'Settings updated successfully.' };

    } catch (error) {
        const message = error instanceof Error ? error.message : "An unexpected error occurred.";
        return { success: false, message };
    }
}

export async function addBankAccountAction(bankDetails: Omit<BankDetails, 'id'>): Promise<{ success: boolean; message: string; bankAccount?: BankDetails }> {
    try {
        const newAccount = await addBankAccount(bankDetails);
        revalidatePath('/admin/settings/company', 'page');
        return { success: true, message: 'Bank account added successfully.', bankAccount: newAccount };
    } catch (error) {
        const message = error instanceof Error ? error.message : "An unexpected error occurred.";
        return { success: false, message };
    }
}

export async function updateBankAccountAction(bankDetails: BankDetails): Promise<{ success: boolean; message: string; bankAccount?: BankDetails }> {
    try {
        const updatedAccount = await updateBankAccount(bankDetails);
        if (!updatedAccount) {
            return { success: false, message: 'Bank account not found.' };
        }
        revalidatePath('/admin/settings/company', 'page');
        return { success: true, message: 'Bank account updated successfully.', bankAccount: updatedAccount };
    } catch (error) {
        const message = error instanceof Error ? error.message : "An unexpected error occurred.";
        return { success: false, message };
    }
}

interface OngoingOrder {
    id: string;
    orderCode: string;
}

// Quick Action Fetchers
export async function getLeadsAction(): Promise<Lead[]> {
    try {
        return await getLeads();
    } catch (error) {
        return [];
    }
}

export async function getQuotableOrdersAction(): Promise<OngoingOrder[]> {
    try {
        const orders: ExportOrderForList[] = await getExportOrders();
        return orders.filter(o => ['Draft'].includes(o.status)).map(o => ({ id: o.id, orderCode: o.orderCode })).sort((a, b) => a.orderCode.localeCompare(b.orderCode));
    } catch (error) {
        return [];
    }
}
export async function getConfirmedOrdersAction(): Promise<OngoingOrder[]> {
    try {
        const orders: ExportOrderForList[] = await getExportOrders();
        return orders.filter(o => ['Confirmed'].includes(o.status)).map(o => ({ id: o.id, orderCode: o.orderCode })).sort((a, b) => a.orderCode.localeCompare(b.orderCode));
    } catch (error) {
        return [];
    }
}
export async function getPaidOrdersAction(): Promise<OngoingOrder[]> {
    try {
        const orders: ExportOrderForList[] = await getExportOrders();
        return orders.filter(o => ['Payment Received'].includes(o.status)).map(o => ({ id: o.id, orderCode: o.orderCode })).sort((a, b) => a.orderCode.localeCompare(b.orderCode));
    } catch (error) {
        return [];
    }
}
export async function getWorkflowReadyOrdersAction(): Promise<OngoingOrder[]> {
    try {
        const orders: ExportOrderForList[] = await getExportOrders();
        return orders.filter(o => ['SO Generated', 'Completed'].includes(o.status)).map(o => ({ id: o.id, orderCode: o.orderCode })).sort((a, b) => a.orderCode.localeCompare(b.orderCode));
    } catch (error) {
        return [];
    }
}

// Auth Actions
export async function logout(): Promise<never> {
    try {
        const { session } = await validateRequest();
        if (session) {
            await lucia.invalidateSession(session.id);
            const sessionCookie = lucia.createBlankSessionCookie();
            cookies().set(sessionCookie.name, sessionCookie.value, sessionCookie.attributes);
        }
    } catch (error) {
        console.error("Logout failed", error);
    }
    return redirect("/login");
}

// HS Code Actions
export async function getHsCodesAction(): Promise<HsCode[]> {
    try {
        return await getHsCodes();
    } catch (error) {
        return [];
    }
}

export async function addHsCodeAction(data: Omit<HsCode, 'id'>): Promise<{ success: boolean; message: string; hsCode?: HsCode }> {
    try {
        const existing = await getHsCodeByCode(data.code);
        if (existing) {
            return { success: false, message: 'An entry with this HS Code already exists.' };
        }
        const newHsCode = await addHsCode(data);
        revalidatePath('/settings/hs-codes', 'page');
        return { success: true, message: 'HS Code added successfully.', hsCode: newHsCode };
    } catch (error) {
        const message = error instanceof Error ? error.message : "An unexpected error occurred.";
        return { success: false, message };
    }
}

export async function updateHsCodeAction(id: string, data: Omit<HsCode, 'id'>): Promise<{ success: boolean; message: string; hsCode?: HsCode }> {
    try {
        const existing = await getHsCodeByCode(data.code);
        if (existing && existing.id !== id) {
            return { success: false, message: 'Another entry with this HS Code already exists.' };
        }
        const updatedHsCode = await updateHsCode(id, data);
        if (!updatedHsCode) {
            return { success: false, message: 'HS Code not found.' };
        }
        revalidatePath('/settings/hs-codes', 'page');
        return { success: true, message: 'HS Code updated successfully.', hsCode: updatedHsCode };
    } catch (error) {
        const message = error instanceof Error ? error.message : "An unexpected error occurred.";
        return { success: false, message };
    }
}

export async function deleteHsCodeAction(id: string): Promise<{ success: boolean; message: string }> {
    try {
        const success = await deleteHsCode(id);
        if (!success) {
            return { success: false, message: 'HS Code not found or could not be deleted.' };
        }
        revalidatePath('/settings/hs-codes', 'page');
        return { success: true, message: 'HS Code deleted successfully.' };
    } catch (error) {
        const message = error instanceof Error ? error.message : "An unexpected error occurred.";
        return { success: false, message };
    }
}

// AI Data Analysis Action
export async function analyzeDataAction(messages: Message[]): Promise<{ success: boolean; analysis?: AnalyzeDataOutput, message?: string; }> {
    try {
        const result = await analyzeData(messages);
        return { success: true, analysis: result };
    } catch (error) {
        console.error("Failed to get AI analysis", error);
        const message = error instanceof Error ? error.message : "An unexpected error occurred.";
        return { success: false, message };
    }
}

// Payment Letter Actions
export async function savePaymentLetterAction(
    letter: Omit<PaymentLetter, 'id' | 'beneficiaries'> & { id?: number, beneficiaries: (Omit<PaymentBeneficiary, 'id'|'paymentLetterId'> & {id?: number})[]}
  ): Promise<{ success: boolean; message: string; letter?: PaymentLetterWithDetails }> {
    try {
      const savedLetter = await savePaymentLetter(letter);
      revalidatePath('/payment-letters');
      if (letter.orderId) {
        revalidatePath(`/export-orders/${letter.orderId}`);
        revalidatePath(`/export-logistics/${letter.orderId}`);
      }
      return { success: true, message: 'Payment letter saved successfully.', letter: savedLetter };
    } catch (error) {
      const message = error instanceof Error ? error.message : "An unexpected error occurred.";
      return { success: false, message };
    }
}
  
export async function deletePaymentLetterAction(id: number): Promise<{ success: boolean; message: string }> {
    try {
      await deletePaymentLetter(id);
      revalidatePath('/payment-letters');
      return { success: true, message: 'Payment letter deleted successfully.' };
    } catch (error) {
      const message = error instanceof Error ? error.message : "An unexpected error occurred.";
      return { success: false, message };
    }
}

export async function addUserAction(userData: NewUser): Promise<{ success: boolean, message: string }> {
    try {
        const { user: adminUser } = await validateRequestAction();
        if (!adminUser || adminUser.role !== 'admin') {
            return { success: false, message: 'Unauthorized' };
        }

        const hashedPassword = await hashPassword(userData.password);
        await addUserToDb({ ...userData, hashedPassword });

        revalidatePath('/admin', 'page');
        return { success: true, message: 'User added successfully.' };
    } catch (error) {
        const message = error instanceof Error ? error.message : "An unexpected error occurred.";
        return { success: false, message };
    }
}

// Admin Actions
export async function updateUserAction(userId: string, data: { role: 'admin' | 'officer'; displayName: string; email: string | null; }): Promise<{ success: boolean, message: string }> {
    try {
        const { user } = await validateRequestAction();
        if (!user || user.role !== 'admin') {
            return { success: false, message: 'Unauthorized' };
        }
        if (user.id === userId && data.role && user.role !== data.role) {
            return { success: false, message: "You cannot change your own role." };
        }

        await updateUser(userId, data);
        revalidatePath('/admin', 'page');
        revalidatePath(`/admin/users/${userId}`, 'page');
        return { success: true, message: `User updated successfully.` };

    } catch (error) {
        const message = error instanceof Error ? error.message : "An unexpected error occurred.";
        return { success: false, message };
    }
}

export async function deleteUserAction(userId: string): Promise<{ success: boolean, message: string }> {
    try {
        const { user: adminUser } = await validateRequestAction();
        if (!adminUser || adminUser.role !== 'admin') {
            return { success: false, message: 'Unauthorized' };
        }
        if (adminUser.id === userId) {
            return { success: false, message: "You cannot delete your own account." };
        }

        await deleteUserFromDb(userId);
        revalidatePath('/admin', 'page');
        return { success: true, message: 'User deleted successfully.' };
    } catch (error) {
        const message = error instanceof Error ? error.message : "An unexpected error occurred.";
        return { success: false, message };
    }
}

// Shareable Quotation Actions
export async function createSharableQuotationLinkAction(orderId: string): Promise<{ success: boolean, token?: string, message?: string }> {
    try {
        const { user } = await validateRequestAction();
        if (!user) {
            return { success: false, message: "Authentication failed." };
        }
        const order = await getOrderById(orderId);
        if (!order) {
            throw new Error("Order not found.");
        }
    
        const newLink = await createSharableQuotation(orderId, order.data?.quoteValidity);
        revalidatePath(`/export-orders/${orderId}`);
        
        return { success: true, token: newLink.id };
    } catch (error) {
        console.error(error);
        const message = error instanceof Error ? error.message : "An unexpected error occurred.";
        return { success: false, message };
    }
}

export async function getPublicQuotationByTokenAction(token: string) {
    try {
        const quotation = await getPublicQuotation(token);
        if (!quotation || !quotation.order) {
            return { success: false, message: "Quotation not found or has expired." };
        }
        const companySettings = await getCompanySettings();
        return { success: true, quotation, companySettings };
    } catch (error) {
        const message = error instanceof Error ? error.message : "An unexpected error occurred.";
        return { success: false, message };
    }
}

export async function getNewQuotationInitialDataAction(): Promise<{ settings: CompanySettings; leads: Lead[]; clients: Client[] }> {
    // Ensure company settings always exist in live environments
    let settings: CompanySettings;
    try {
        settings = await getCompanySettings();
    } catch (e) {
        // Initialize with safe defaults if not found
        const defaultCompanySettings: CompanySettings = {
            companyProfiles: {
                Makka: { name: 'Makka', address: '2 Ahmed Mostafa St., Salah Salem, Cairo, Egypt', phone: 'N/A', email: 'contact@makka.com', website: 'www.makka.com', logoUrl: '' },
                MIG: { name: 'MIG', address: '2 Ahmed Mostafa St., Salah Salem, Cairo, Egypt', phone: 'N/A', email: 'contact@mig.com', website: 'www.mig.com', logoUrl: '' },
                Fibcoglobal: { name: 'Fibco Global', address: 'Dubai, UAE', phone: 'N/A', email: 'contact@fibco.com', website: 'www.fibco.com', logoUrl: '' },
            },
            defaultHeader: '',
            defaultFooter: '',
            bankAccounts: [],
            paymentTerms: ['CASH IN ADVANCE', 'CAD', 'LC AT SIGHT', '30 DAYS CREDIT', '60 DAYS CREDIT', '90 DAYS CREDIT', '120 DAYS CREDIT', '150 DAYS CREDIT', '180 DAYS CREDIT', 'DIRECT SALE', 'INSTALLMENTS', 'BEFORE SHIPPING', 'DEFFERED', 'FOC'],
            deliveryTerms: ['AIR EXPRESS', 'AIR FRIEGHT', 'CFR', 'CIF', 'CIP', 'CPT', 'DAP', 'DAT', 'DDP', 'DDU', 'EXW', 'FAS', 'FCA', 'FOB'],
            deliveryMethods: ['Sea', 'Air Express', 'Air Cargo', 'Inland'],
            currencies: ['USD', 'EUR', 'EGP'],
            uomOptions: ['MC', 'Roll', 'Kg', 'Kit', 'PC', 'Pallet'],
            expenseTypes: ['Insurance', 'Packaging', 'Freight', 'Customs Clearance', 'Documents & Legalization'],
            kpiSettings: {
                creationToQuotation: 1, quotationToConfirmation: 5, confirmationToPI: 1, piToPayment: 7, paymentToSO: 1,
                soToLegalSubmission: 2, legalSubmissionToCompletion: 5, legalCompletionToDocsSent: 1, soToOutOfProduction: 10,
                outOfProductionToPickupBooking: 1, pickupBookingToActualPickup: 2, actualPickupToArrivalAtPOL: 1,
                arrivalAtPOLToNafeza: 1, nafezaToOnBoard: 3, onBoardToETD: 1, etdToETA: 15, etaToDocsToBroker: 1,
                docsToBrokerToCertOpening: 1, certOpeningToInspection: 2, inspectionToCustomsCleared: 1,
                customsClearedToSettlementReceived: 2, settlementToForm13Received: 1, form13ReceivedToSentToAccounting: 1, totalCycleTime: 60,
            }
        };
        settings = await updateCompanySettings(defaultCompanySettings);
    }

    const [leads, clients] = await Promise.all([getLeads(), getClients()]);
    return { settings, leads, clients };
}
