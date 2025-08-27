'use server';

import { ai } from '@/ai/genkit';
import { z } from 'zod';
import type { AnalyzeDataOutput } from '@/lib/types';
import { db } from '@/lib/db';
import * as schema from '@/lib/db/schema';

// ===== SCHEMAS =====
const ImportOrderToolSchema = z.object({
  id: z.string().describe('The unique ID of the order.'),
  orderCode: z.string(),
  status: z.string(),
  originCountry: z.string(),
  goodsType: z.string(),
  clientName: z.string().optional(),
  totalAmount: z.string().optional(),
  currency: z.string().optional(),
  lastUpdated: z.string(),
  billOfLadingNumber: z.string().optional().describe('The Bill of Lading (B/L) number.'),
});

const ClientToolSchema = z.object({
  id: z.string().describe('The unique ID of the client.'),
  name: z.string(),
  country: z.string(),
  contactPerson: z.string(),
});

// ===== TOOLS =====
export const getImportOrdersTool = ai.defineTool(
  {
    name: 'getImportOrdersTool',
    description: 'Fetches a complete list of all import orders from the database. The AI should then filter this list to answer specific user questions.',
    outputSchema: z.array(ImportOrderToolSchema),
  },
  async () => {
    // NOTE: This currently fetches from exportOrders. For a real import app, you would create an `importOrders` table and query that instead.
    const orders = await db.query.exportOrders.findMany({
      columns: {
        id: true,
        orderCode: true,
        status: true,
        destinationCountry: true, // We'll map this to originCountry for the example
        goodsType: true,
        data: true,
        lastUpdated: true,
      },
      with: {
        client: { columns: { name: true } }
      }
    });

    return orders.map(o => ({
      id: o.id,
      orderCode: o.orderCode.replace('EXP', 'IMP'), // Example transformation
      status: o.status,
      originCountry: o.destinationCountry, // Mapping for import context
      goodsType: o.goodsType,
      clientName: o.client?.name,
      totalAmount: o.data?.totalAmount ?? '',
      currency: o.data?.currency ?? '',
      lastUpdated: o.lastUpdated,
      billOfLadingNumber: o.data?.billOfLadingNumber ?? '',
    }));
  }
);

export const getClientsTool = ai.defineTool(
  {
    name: 'getClientsTool',
    description: 'Retrieves a complete list of all client records. The AI should then filter this list to answer specific user questions.',
    outputSchema: z.array(ClientToolSchema),
  },
  async () => {
    return await db.query.clients.findMany({
      columns: {
        id: true,
        name: true,
        country: true,
        contactPerson: true,
      },
    });
  }
);

// ===== PROMPT =====
const systemPrompt = `
You are an AI assistant for an **ImportFlow** application.

You have two main functions:

1.  **Answer questions about import orders and clients**: Use the provided tools to fetch a complete list of all data. It is your responsibility to analyze and filter this data to answer the user's specific question.
    *   Example: "How many import orders are in transit?" → Use getImportOrdersTool, then count the results and respond with the number.
    *   Example: "Show me orders from 'Global Exports Inc'" → Use getClientsTool to find the client, then getImportOrdersTool, filter by that client, and respond with a Markdown list.
    *   Example: "Show me imports from Germany" → Use getImportOrdersTool, filter for Germany, and respond with a Markdown list of matching orders.

2.  **Provide guidance** on how to use the import application, based on the Application Guide below.
    *   Example: "How do I clear customs?" → Provide clear, step-by-step instructions based on the guide.

---
**Application Guide (for Import App)**

*   **How to mark an order as 'Received':**
    1.  Navigate to the specific import order.
    2.  Go to the "Logistics" tab.
    3.  Find the "Receiving & Inspection" section.
    4.  Click the "Confirm Goods Received" button. This will mark the order as 'Received' in the system.

---

**IMPORTANT BEHAVIOR:**
- When a tool is used, **do not** just say "I have retrieved the data." Instead, provide a brief, helpful summary. For example, if you fetch orders, say "I've found 10 import orders. Would you like a summary, or do you have a more specific question?"
- **Create hyperlinks** for order codes and client names using Markdown syntax.
  - For import orders: \`[Order Code](/import-orders/ORDER_ID)\` (e.g., \`[IMP001](/import-orders/xyz-123)\`)
  - For clients: \`[Client Name](/clients/CLIENT_ID)\` (e.g., \`[Global Exports Inc](/clients/abc-456)\`)
- Always return well-formatted **Markdown only**.
- Do not use JSON formatting in your final response.
`;

// ===== FLOW =====
export const analyzeImportData = async (query: string): Promise<AnalyzeDataOutput> => {
  try {
    const result = await ai.generate({
      model: 'googleai/gemini-1.5-flash',
      system: systemPrompt,
      prompt: query,
      tools: [getImportOrdersTool, getClientsTool],
    });

    const text = result.text || "I've retrieved the data for your import orders. What would you like to know about it?";
    if (!text) {
        throw new Error("AI returned an empty response.");
    }
    return { response: text };
  } catch (error: any) {
    console.error('AI import data analysis failed:', error);
    return {
      response: `❌ An error occurred: ${error.message || 'Unknown error'}`,
    };
  }
};
