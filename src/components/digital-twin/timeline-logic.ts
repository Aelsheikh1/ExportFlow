

import type { ExportOrderData, TimelineStage, StageStatus, GeneratedDocument, UploadedDocument } from "@/lib/types";
import { format } from 'date-fns';

export const STAGE_NAMES = [
  "Order Placed",
  "Quoted",
  "Confirmed",
  "PI Generated",
  "Payment Received",
  "SO Generated",
  "Goods Prep",
  "Legal Docs",
  "Shipping",
  "Clearance",
  "In Transit",
  "Delivered",
];

const stageStatusCheckers: Record<string, (data: ExportOrderData) => boolean> = {
    "Order Placed": (data) => !!data.orderCreationDate,
    "Quoted": (data) => !!data.quotationDate,
    "Confirmed": (data) => !!data.confirmationDate,
    "PI Generated": (data) => !!data.proformaInvoiceDate,
    "Payment Received": (data) => !!data.paymentDate,
    "SO Generated": (data) => !!data.salesOrderDate,
    "Goods Prep": (data) => !!data.outOfProductionDate,
    "Legal Docs": (data) => !!data.legalizationCompletionDate,
    "Shipping": (data) => !!data.shippedDate, // When it leaves the port
    "Clearance": (data) => !!data.customsClearedDate,
    "In Transit": (data) => !!data.arrivalDate,
    "Delivered": (data) => !!data.finalDeliveryDate,
};

const getStageTimestamp = (stageName: string, data: ExportOrderData): string | undefined => {
    switch (stageName) {
        case "Order Placed": return data.orderCreationDate;
        case "Quoted": return data.quotationDate;
        case "Confirmed": return data.confirmationDate;
        case "PI Generated": return data.proformaInvoiceDate;
        case "Payment Received": return data.paymentDate;
        case "SO Generated": return data.salesOrderDate;
        case "Goods Prep": return data.outOfProductionDate;
        case "Legal Docs": return data.legalizationCompletionDate;
        case "Shipping": return data.shippedDate;
        case "Clearance": return data.customsClearedDate;
        case "In Transit": return data.arrivalDate;
        case "Delivered": return data.finalDeliveryDate;
        default: return undefined;
    }
}


export function getTimelineStages(orderStatus: string, data: ExportOrderData, allGenerated: GeneratedDocument[], allUploaded: UploadedDocument[]): TimelineStage[] {
    const stages: TimelineStage[] = [];
    let currentStageFound = false;

    for (let i = 0; i < STAGE_NAMES.length; i++) {
        const name = STAGE_NAMES[i];
        const isComplete = stageStatusCheckers[name] ? stageStatusCheckers[name](data) : false;
        
        let status: StageStatus = "Pending";
        
        if (!currentStageFound) {
            if (isComplete) {
                status = "Completed";
            } else {
                status = "In Progress";
                currentStageFound = true;
            }
        }
        
        // Handle final completed state
        if (orderStatus === 'Completed') {
            status = 'Completed';
            currentStageFound = true;
        }

        const timestamp = getStageTimestamp(name, data);

        stages.push({ 
            id: i, 
            name, 
            status, 
            timestamp: timestamp ? format(new Date(timestamp), 'PP') : undefined,
            details: {}, // Can be expanded later
            documents: [] // Can be expanded later
        });
    }

    return stages;
}

export const getOrderSteps = (data: ExportOrderData): { currentStep: string, nextStep: string } => {
    // If order is completed, no more steps.
    if (data.finalDeliveryDate || data.status === 'Completed') {
        return { currentStep: "Completed", nextStep: "-" };
    }

    // Go through stages in order and find the first one that isn't complete.
    for (const stageName of STAGE_NAMES) {
        const isComplete = stageStatusCheckers[stageName] ? stageStatusCheckers[stageName](data) : false;
        
        if (!isComplete) {
            const currentStep = stageName;
            const currentIndex = STAGE_NAMES.indexOf(currentStep);
            const nextStep = STAGE_NAMES[currentIndex + 1] || "Finalize Order";
            return { currentStep, nextStep };
        }
    }

    // Fallback if all stages are somehow complete but order status isn't.
    return { currentStep: "Completed", nextStep: "-" };
};
