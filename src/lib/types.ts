
import type { clients, clientDocuments, exportOrders, generatedDocuments, uploadedDocuments, users, hsCodes, paymentLetters, paymentBeneficiaries, leads, quotations, sharableQuotations } from './db/schema';
import { type InferSelectModel } from 'drizzle-orm';
import { z } from "zod";

export type Lead = InferSelectModel<typeof leads>;
export type Quotation = InferSelectModel<typeof quotations>;
export type Client = InferSelectModel<typeof clients>;
export type ClientDocument = InferSelectModel<typeof clientDocuments>;
export type ExportOrder = InferSelectModel<typeof exportOrders>;
export type GeneratedDocument = InferSelectModel<typeof generatedDocuments>;
export type UploadedDocument = InferSelectModel<typeof uploadedDocuments>;
export type HsCode = InferSelectModel<typeof hsCodes>;
export type PaymentLetter = InferSelectModel<typeof paymentLetters>;
export type PaymentBeneficiary = InferSelectModel<typeof paymentBeneficiaries>;

export interface LeadWithQuotations extends Lead {
    quotations: Quotation[];
}

export interface QuotationWithLead extends Quotation {
    lead: Lead;
    data: QuotationData;
}

export interface PaymentLetterWithDetails extends PaymentLetter {
    beneficiaries: PaymentBeneficiary[];
    order?: { orderCode: string } | null;
}

export interface OrderItem {
  id: string;
  itemCode?: string;
  itemERPCode?: string;
  description: string;
  quantity: number;
  unitPrice: number;
  totalPrice: number;
  hsCode: string;
  uom: string; // Unit of Measurement
  arabicDescription?: string;
  netWeight?: number;
  grossWeight?: number;
  length?: number;
  width?: number;
  height?: number;
  countryOfOrigin?: string;
}

export interface AdditionalExpense {
  id: string;
  name: string;
  value: number;
}

// Extended data structure for the Digital Twin feature
export interface DigitalTwinData {
  // Dates that determine stage completion
  orderCreationDate?: string;
  quotationDate?: string;
  confirmationDate?: string;
  proformaInvoiceDate?: string;
  paymentDate?: string;
  salesOrderDate?: string;
  productionStartDate?: string;
  productionCompleteDate?: string;
  carrierBookingDate?: string;
  goodsAtPortDate?: string;
  customsClearedDate?: string;
  shippedDate?: string; // ATD
  arrivalDate?: string; // ETA/ATA
  finalDeliveryDate?: string;
  // Responsible parties
  productionContact?: string;
  logisticsContact?: string;
  customsBroker?: string;
}

export interface QuotationData {
    leadName: string;
    leadCountry: string;
    leadEmail: string;
    leadContactPerson: string;
    company: CompanyKey;
    goodsType?: string;
    items: OrderItem[];
    currency?: string;
    totalAmount?: string;
    // Aggregated/computed fields used in documents
    // hsCodes: a comma-separated list of unique HS codes across items
    hsCodes?: string;
    // countryOfOrigin: top-level origin for the shipment; if multiple origins, leave undefined or set to a descriptive string in UI layer
    countryOfOrigin?: string;
    deliveryMethod?: string;
    deliveryTerm?: string;
    paymentTerm?: string;
    quoteValidity?: string;
    remarks?: string;
    portOfLoading?: string;
    portOfDischarge?: string;
    additionalExpenses?: AdditionalExpense[];
    itemsSubTotal?: number;
    expensesTotal?: number;
    subTotal?: number;
    discountPercentage?: number;
    discountAmount?: number;
    netTotal?: number;
    totalAmountInWords?: string;
    installmentDetails?: string;
    cancellationReason?: string;
}

// Combining base order data with Digital Twin data
export interface ExportOrderData extends QuotationData, DigitalTwinData {
  clientName: string;
  clientAka?: string;
  clientAddress?: string;
  clientTel?: string;
  contactPerson?: string;
  clientCity?: string;
  expoOrderNumber?: string;
  expoSalesOrderNumber?: string;
  proformaInvoiceNumber?: string;
  electronicInvoiceNumber?: string;
  packingListNumber?: string;
  invoiceDate?: string;
  bankAccountId: string;
  countryOfOrigin?: string;
  notifyParty?: string;
  hsCodes?: string;
  // New Workflow fields
  exportType: 'EGY Origin' | 'Non-EGY Origin' | 'Mixed (EGY & Non-EGY)' | 'Direct Sale';
  // EGY Origin fields
  factoryName?: string;
  factoryDocuments?: string[]; // Placeholder for document IDs/URLs
  // Non-EGY Origin fields
  importDeclarationNumber?: string;
  importPoNumber?: string;
  supplierName?: string;
  // Goods Prep
  outOfProductionDate?: string;
  clientLabelApprovalStatus?: 'Pending' | 'Approved' | 'Changes Requested' | 'Not Applicable';
  labelText?: string;
  labelsPerPage?: number;
  goodsPrepRemarks?: string;
  // Legal Docs
  acidNumber?: string;
  legalAffairsSubmissionDate?: string;
  legalizationCompletionDate?: string;
  cooType?: 'Broker - Local' | 'Legal - Foreign' | 'Not Applicable';
  finalDocumentsSentToClientDate?: string;
  legalDocsRemarks?: string;
  // Shipping & Logistics
  pickupBookingDate?: string;
  actualPickupDate?: string;
  arrivalAtPolDate?: string;
  nafezaSubmissionDate?: string;
  shipmentOnBoardDate?: string;
  carrierName?: string;
  vesselNumber?: string;
  billOfLadingNumber?: string;
  shippingLine?: string;
  freightForwarderName?: string;
  shippingCost?: number;
  shippingCurrency?: string;
  shippingRemarks?: string;
  // Insurance
  insurancePolicyNumber?: string;
  insuranceProvider?: string;
  insuranceAmount?: number;
  insuranceCurrency?: string;
  insuranceRemarks?: string;
  // Clearance
  brokerDocumentsSentDate?: string;
  shipmentCertificateOpeningDate?: string;
  initialInspectionDate?: string;
  brokerSettlementReceivedDate?: string;
  form13ReceivedDate?: string;
  form13SentToAccountingDate?: string;
  clearanceCompany?: string;
  clearanceCost?: number;
  clearanceCurrency?: string;
  clearanceRemarks?: string;
  status?: 'Draft' | 'Quoted' | 'Confirmed' | 'PI Generated' | 'Payment Received' | 'SO Generated' | 'Shipping' | 'Completed' | 'Archived';
}


export interface ExportOrderWithClient extends Omit<ExportOrder, 'data' | 'generatedDocuments' | 'uploadedDocuments'> {
  data: ExportOrderData;
  clientName: string;
  generatedDocuments: GeneratedDocument[];
  uploadedDocuments: UploadedDocument[];
  paymentLetters: PaymentLetterWithDetails[];
  quotation: Quotation | null;
}

export type BundleType = 'Export' | 'LC Payment' | 'Clearance';
export type VersionType = 'Draft' | 'Final';

export interface GenerationOptions {
    bundleType: BundleType,
    versionType: VersionType,
    fieldsToInclude: string[],
    header?: string,
    footer?: string,
}

export interface NewExportOrderData {
  clientId: string;
  destinationCountry: string;
  goodsType: string;
  deliveryMethod: string;
  deliveryTerm: string;
  paymentTerm: string;
  currency: string;
  items: Omit<OrderItem, 'id' | 'totalPrice'>[];
  bankAccountId: string;
  portOfLoading: string;
  portOfDischarge: string;
  company: 'Makka' | 'MIG' | 'Fibcoglobal';
  exportType: 'EGY Origin' | 'Non-EGY Origin' | 'Mixed (EGY & Non-EGY)' | 'Direct Sale';
}

export interface BankDetails {
    id: string;
    bankName: string;
    currency: string;
    accountName: string;
    accountNumber: string;
    swiftBic?: string;
    iban?: string;
}

export type CompanyProfile = {
  name: string;
  address: string;
  phone: string;
  email: string;
  website: string;
  logoUrl: string;
}

export type CompanyKey = 'Makka' | 'MIG' | 'Fibcoglobal';

export type KpiSettings = {
    [key: string]: number;
    // Sales Cycle
    creationToQuotation: number;
    quotationToConfirmation: number;
    confirmationToPI: number;
    piToPayment: number;
    paymentToSO: number;
    // Document Cycle
    soToLegalSubmission: number;
    legalSubmissionToCompletion: number;
    legalCompletionToDocsSent: number;
    // Production & Pickup Cycle
    soToOutOfProduction: number;
    outOfProductionToPickupBooking: number;
    pickupBookingToActualPickup: number;
    actualPickupToArrivalAtPOL: number;
    // Shipping Cycle
    arrivalAtPOLToNafeza: number;
    nafezaToOnBoard: number;
    onBoardToETD: number;
    etdToETA: number;
    // Clearance Cycle
    etaToDocsToBroker: number;
    docsToBrokerToCertOpening: number;
    certOpeningToInspection: number;
    inspectionToCustomsCleared: number;
    customsClearedToSettlementReceived: number;
    settlementToForm13Received: number;
    form13ReceivedToSentToAccounting: number;
    // Grand Total
    totalCycleTime: number;
}

export interface CompanySettings {
  companyProfiles: Record<CompanyKey, CompanyProfile>;
  defaultHeader: string;
  defaultFooter: string;
  bankAccounts: BankDetails[];
  paymentTerms: string[];
  deliveryTerms: string[];
  deliveryMethods: string[];
  currencies: string[];
  uomOptions: string[];
  expenseTypes: string[];
  fromEmail?: string;
  legalAffairsEmail?: string;
  kpiSettings?: KpiSettings;
}

export type ExportOrderForList = Omit<ExportOrder, 'clientId' | 'data'> & {
    data: ExportOrderData;
    clientName: string;
    clientAka: string | null;
    generatedDocuments: GeneratedDocument[];
    uploadedDocuments: UploadedDocument[];
    quotation: QuotationWithLead | null;
};

export interface SalesOrderForList extends Pick<ExportOrder, 'id' | 'orderCode' | 'status' | 'destinationCountry' | 'data'> {
  clientName: string;
  salesOrderDocument: GeneratedDocument | null;
}

export type UserForList = Omit<InferSelectModel<typeof users>, 'hashedPassword'>;
export type NewUser = Omit<UserForList, 'id'| 'role'> & { password: string, role: 'admin' | 'officer' };
export type SharableQuotation = InferSelectModel<typeof sharableQuotations>;

// Digital Twin specific types
export type StageStatus = "Completed" | "In Progress" | "Pending";

export interface TimelineStage {
    id: number;
    name: string;
    status: StageStatus;
    timestamp?: string;
    details?: { 
        [key: string]: string | undefined,
        responsible?: string,
    };
    documents: (GeneratedDocument | UploadedDocument)[];
}

// AI Analytics Types - REBUILT FOR QONSOL
export const AnalyzeDataOutputSchema = z.object({
  response: z.string().describe("The AI's complete response to the user's query, formatted in Markdown."),
});
export type AnalyzeDataOutput = z.infer<typeof AnalyzeDataOutputSchema>;
