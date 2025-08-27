
import { ExportOrderForList, ExportOrderData, KpiSettings } from './types';
import { parseISO, differenceInBusinessDays } from 'date-fns';

export interface KpiValue {
  target: number;
  actual: number | null;
  variance: number;
}

export type OrderKpis = {
    [key in keyof KpiSettings]: KpiValue;
};

export interface OrderKpiData {
  orderId: string;
  orderCode: string;
  clientName: string;
  kpis: OrderKpis;
  kpiLabels: Record<keyof OrderKpis, string>;
}

type KpiStepDefinition = {
    key: keyof KpiSettings;
    label: string;
    description: string;
    startField: keyof ExportOrderData;
    endField: keyof ExportOrderData;
    defaultTarget: number;
};

export const kpiStepDefinitions: KpiStepDefinition[] = [
    // Sales Cycle
    { key: 'creationToQuotation', label: 'Creation to Quotation', description: 'From initial order creation to first quotation.', startField: 'orderCreationDate', endField: 'quotationDate', defaultTarget: 1 },
    { key: 'quotationToConfirmation', label: 'Quotation to Confirmation', description: 'From quotation generation to client confirmation.', startField: 'quotationDate', endField: 'confirmationDate', defaultTarget: 5 },
    { key: 'confirmationToPI', label: 'Confirmation to PI', description: 'From client confirmation to Proforma Invoice generation.', startField: 'confirmationDate', endField: 'proformaInvoiceDate', defaultTarget: 1 },
    { key: 'piToPayment', label: 'PI to Payment', description: 'From Proforma Invoice to payment receipt confirmation.', startField: 'proformaInvoiceDate', endField: 'paymentDate', defaultTarget: 7 },
    { key: 'paymentToSO', label: 'Payment to SO', description: 'From payment receipt to Sales Order generation.', startField: 'paymentDate', endField: 'salesOrderDate', defaultTarget: 1 },
    // Document Cycle
    { key: 'soToLegalSubmission', label: 'SO to Legal Submission', description: 'From Sales Order to submitting documents to legal affairs.', startField: 'salesOrderDate', endField: 'legalAffairsSubmissionDate', defaultTarget: 2 },
    { key: 'legalSubmissionToCompletion', label: 'Legal Submission to Completion', description: 'Duration of the legal review and legalization process.', startField: 'legalAffairsSubmissionDate', endField: 'legalizationCompletionDate', defaultTarget: 5 },
    { key: 'legalCompletionToDocsSent', label: 'Legal Completion to Docs Sent', description: 'Time taken to send final documents to the client.', startField: 'legalizationCompletionDate', endField: 'finalDocumentsSentToClientDate', defaultTarget: 1 },
    // Production & Pickup Cycle
    { key: 'soToOutOfProduction', label: 'SO to Out of Production', description: 'Time from Sales Order until goods are ready.', startField: 'salesOrderDate', endField: 'outOfProductionDate', defaultTarget: 10 },
    { key: 'outOfProductionToPickupBooking', label: 'Production to Pickup Booking', description: 'Time to book a carrier after goods are ready.', startField: 'outOfProductionDate', endField: 'pickupBookingDate', defaultTarget: 1 },
    { key: 'pickupBookingToActualPickup', label: 'Booking to Actual Pickup', description: 'Time between booking and actual goods pickup.', startField: 'pickupBookingDate', endField: 'actualPickupDate', defaultTarget: 2 },
    { key: 'actualPickupToArrivalAtPOL', label: 'Pickup to Arrival at POL', description: 'Time for goods to travel from factory to Port of Loading.', startField: 'actualPickupDate', endField: 'arrivalAtPolDate', defaultTarget: 1 },
    // Shipping Cycle
    { key: 'arrivalAtPOLToNafeza', label: 'Arrival at POL to Nafeza', description: 'Time to submit documents on Nafeza after goods arrival.', startField: 'arrivalAtPolDate', endField: 'nafezaSubmissionDate', defaultTarget: 1 },
    { key: 'nafezaToOnBoard', label: 'Nafeza to On Board', description: 'Time from Nafeza submission until shipment is on the vessel.', startField: 'nafezaSubmissionDate', endField: 'shipmentOnBoardDate', defaultTarget: 3 },
    { key: 'onBoardToETD', label: 'On Board to ETD', description: 'Time from being on board to actual departure.', startField: 'shipmentOnBoardDate', endField: 'shippedDate', defaultTarget: 1 },
    { key: 'etdToETA', label: 'ETD to ETA', description: 'The duration of the sea/air freight.', startField: 'shippedDate', endField: 'arrivalDate', defaultTarget: 15 },
    // Clearance Cycle
    { key: 'etaToDocsToBroker', label: 'ETA to Docs to Broker', description: 'Time to send documents to the customs broker after arrival.', startField: 'arrivalDate', endField: 'brokerDocumentsSentDate', defaultTarget: 1 },
    { key: 'docsToBrokerToCertOpening', label: 'Docs to Cert. Opening', description: 'Time for broker to open the customs certificate.', startField: 'brokerDocumentsSentDate', endField: 'shipmentCertificateOpeningDate', defaultTarget: 1 },
    { key: 'certOpeningToInspection', label: 'Cert. Opening to Inspection', description: 'Time waiting for customs inspection.', startField: 'shipmentCertificateOpeningDate', endField: 'initialInspectionDate', defaultTarget: 2 },
    { key: 'inspectionToCustomsCleared', label: 'Inspection to Cleared', description: 'Time to get final customs clearance after inspection.', startField: 'initialInspectionDate', endField: 'customsClearedDate', defaultTarget: 1 },
    { key: 'customsClearedToSettlementReceived', label: 'Cleared to Settlement Rcvd', description: 'Time to receive settlement docs from broker.', startField: 'customsClearedDate', endField: 'brokerSettlementReceivedDate', defaultTarget: 2 },
    { key: 'settlementToForm13Received', label: 'Settlement to Form 13 Rcvd', description: 'Time between receiving settlement and Form 13.', startField: 'brokerSettlementReceivedDate', endField: 'form13ReceivedDate', defaultTarget: 1 },
    { key: 'form13ReceivedToSentToAccounting', label: 'Form 13 to Accounting', description: 'Time to forward Form 13 to the accounting department.', startField: 'form13ReceivedDate', endField: 'form13SentToAccountingDate', defaultTarget: 1 },
    // Grand Total
    { key: 'totalCycleTime', label: 'Total Order Cycle', description: 'From order creation to final delivery.', startField: 'orderCreationDate', endField: 'finalDeliveryDate', defaultTarget: 60 },
];


// Set Friday (5) and Saturday (6) as weekends for differenceInBusinessDays
const getBusinessDays = (startDate?: string, endDate?: string): number | null => {
  if (!startDate || !endDate) return null;

  try {
    const start = parseISO(startDate);
    const end = parseISO(endDate);

    if (isNaN(start.getTime()) || isNaN(end.getTime()) || end < start) {
      return null;
    }
    
    // We add 1 because differenceInBusinessDays is exclusive of the end date.
    // e.g., Monday to Tuesday is 1 day, not 0.
    return differenceInBusinessDays(end, start) + 1;
  } catch (error) {
    console.error("Error calculating business days:", error);
    return null;
  }
}

const calculateKpiValue = (actual: number | null, target: number): KpiValue => {
  const variance = actual !== null ? actual - target : 0;
  return { actual, target, variance };
}

export function calculateAllOrderKpis(orders: ExportOrderForList[], kpiSettings?: KpiSettings): OrderKpiData[] {
  const defaultTargets: KpiSettings = kpiStepDefinitions.reduce((acc, step) => {
      (acc as any)[step.key] = step.defaultTarget;
      return acc;
  }, {} as KpiSettings);

  const targets = { ...defaultTargets, ...kpiSettings };

  const kpiLabels = kpiStepDefinitions.reduce((acc, step) => {
    (acc as any)[step.key] = step.label;
    return acc;
  }, {} as Record<keyof OrderKpis, string>);

  return orders.map(order => {
    const data = order.data as ExportOrderData;

    const kpis = kpiStepDefinitions.reduce((acc, step) => {
        const actualDays = getBusinessDays(data[step.startField] as string, data[step.endField] as string);
        (acc as any)[step.key] = calculateKpiValue(actualDays, targets[step.key]);
        return acc;
    }, {} as OrderKpis);

    return {
      orderId: order.id,
      orderCode: order.orderCode,
      clientName: order.clientName,
      kpis,
      kpiLabels
    };
  });
}
