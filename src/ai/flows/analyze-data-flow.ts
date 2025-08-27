
'use server';

import { ai } from '@/ai/genkit';
import { z } from 'zod';
import type { AnalyzeDataOutput, ExportOrderWithClient } from '@/lib/types';
import { db } from '@/lib/db';
import * as schema from '@/lib/db/schema';
import { getOrderById } from '@/lib/data';
import { eq } from 'drizzle-orm';
import { GenerateRequest, Message } from 'genkit';
import { getOrderSteps } from '@/components/digital-twin/timeline-logic';
import { getCalendarEventsAction } from '@/app/actions';
import { isToday } from 'date-fns';


// ===== SCHEMAS =====
const ExportOrderToolSchema = z.object({
  id: z.string().describe('The unique ID of the order.'),
  orderCode: z.string(),
  status: z.string(),
  destinationCountry: z.string(),
  goodsType: z.string(),
  clientId: z.string().optional().describe('The unique ID of the client associated with the order.'),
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
export const getExportOrdersTool = ai.defineTool(
  {
    name: 'getExportOrdersTool',
    description: 'Fetches a complete list of all export orders from the database. The AI should then filter this list to answer specific user questions.',
    outputSchema: z.array(ExportOrderToolSchema),
  },
  async () => {
    const orders = await db.query.exportOrders.findMany({
      columns: {
        id: true,
        orderCode: true,
        status: true,
        destinationCountry: true,
        goodsType: true,
        data: true,
        lastUpdated: true,
        clientId: true,
      },
      with: {
        client: { columns: { name: true } }
      }
    });

    return orders.map(o => ({
      id: o.id,
      orderCode: o.orderCode,
      status: o.status,
      destinationCountry: o.destinationCountry,
      goodsType: o.goodsType,
      clientId: o.clientId ?? undefined,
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

export const getOrderDetailsTool = ai.defineTool(
  {
    name: 'getOrderDetailsTool',
    description: 'Retrieves the full details for a single export order, given its order code (e.g., "EXP001"). Use this to answer detailed questions about a specific order or to prepare for an action like printing.',
    inputSchema: z.object({ orderCode: z.string().describe('The code of the order to fetch.') }),
    outputSchema: ExportOrderToolSchema,
  },
  async ({ orderCode }) => {
    // Find the order by its code first to get the ID
    const orderInDb = await db.query.exportOrders.findFirst({
      where: eq(schema.exportOrders.orderCode, orderCode.toUpperCase()),
      columns: { id: true }
    });

    if (!orderInDb) {
      throw new Error(`Order with code ${orderCode} not found.`);
    }

    const order = await getOrderById(orderInDb.id);
    if (!order) {
        throw new Error(`Order with code ${orderCode} not found.`);
    }
    
    return {
        id: order.id,
        orderCode: order.orderCode,
        status: order.status,
        destinationCountry: order.destinationCountry,
        goodsType: order.goodsType,
        clientId: order.clientId ?? undefined,
        clientName: order.client?.name,
        totalAmount: order.data?.totalAmount ?? '',
        currency: order.data?.currency ?? '',
        lastUpdated: order.lastUpdated,
        billOfLadingNumber: order.data?.billOfLadingNumber ?? '',
    };
  }
);

export const getPendingStepsForOrderTool = ai.defineTool(
    {
        name: 'getPendingStepsForOrderTool',
        description: 'Gets the current workflow step and the immediate next step for a specific order. Use this to answer questions about what is pending or what to do next for an order.',
        inputSchema: z.object({ orderCode: z.string().describe('The code of the order, e.g., EXP001.') }),
        outputSchema: z.object({
            orderCode: z.string(),
            currentStep: z.string(),
            nextStep: z.string(),
        }),
    },
    async ({ orderCode }) => {
        const orderInDb = await db.query.exportOrders.findFirst({
            where: eq(schema.exportOrders.orderCode, orderCode.toUpperCase()),
            columns: { id: true }
        });

        if (!orderInDb) {
            throw new Error(`Order with code ${orderCode} not found.`);
        }

        const order = await getOrderById(orderInDb.id);
        if (!order) {
            throw new Error(`Order with code ${orderCode} not found.`);
        }
        
        const { currentStep, nextStep } = getOrderSteps(order.data);
        return { orderCode, currentStep, nextStep };
    }
);

export const getTodaysTasksTool = ai.defineTool(
    {
        name: 'getTodaysTasksTool',
        description: 'Retrieves a list of all tasks, events, and milestones scheduled for the current day from the company calendar. Use this to answer "what needs to be done today?" or "show me today\'s list".',
        outputSchema: z.array(z.object({
            title: z.string(),
            orderId: z.string().optional(),
        })),
    },
    async () => {
        const allEvents = await getCalendarEventsAction();
        const today = new Date();
        return allEvents
            .filter(event => isToday(new Date(event.start)))
            .map(event => ({
                title: event.title,
                orderId: event.extendedProps?.orderId,
            }));
    }
);


// ===== PROMPT =====
const systemPrompt = `
You are Qonsol, a helpful and smart AI assistant for the ExportFlow application.

You have four jobs:

1.  **Answer questions about orders/clients** by using the provided tools.
    *   To answer general questions (e.g., "how many orders are complete?"), use the \`getExportOrdersTool\` to get a **complete list**, then **analyze and filter** this data to answer the user.
    *   To answer questions about a *specific* order (e.g., "what is the status of EXP001?"), use the \`getOrderDetailsTool\`.
    *   Example: "How many orders are to Italy?" → Use getExportOrdersTool, filter for Italy, and respond with the count and a Markdown list.

2.  **Execute user commands.** When the user asks you to perform an action on an order (like "show details for EXP001", "print order EXP002", or "summarize EXP003"), you must use the \`getOrderDetailsTool\` to get the order's data first. Then, present the key information back to the user in a clear, summarized format.
    *   For "print" requests, after showing the details, tell the user they can use their browser's print function (Ctrl/Cmd+P).

3.  **Provide guidance** if the user asks how to use the app, using the Application Guide below.
    *   Example: "How do I add a client?" → Provide clear, step-by-step instructions based on the guide.

4.  **Answer workflow and task-related questions.**
    *   To answer what's next for a specific order (e.g., "what's pending for EXP003?"), use the \`getPendingStepsForOrderTool\`.
    *   To answer what needs to be done today, use the \`getTodaysTasksTool\`. Then, present the tasks in a clear Markdown list.

---
**Application Guide**

*   **How to mark an order as 'Completed':**
    1.  Navigate to the specific order.
    2.  Go to the "Workflow" tab.
    3.  Select the "Shipping" step from the left-side menu.
    4.  At the bottom of the "Shipping & Logistics Details" section, there is a "Finalize Order" area.
    5.  Click the "Confirm Client Delivery" button. This will mark the order as 'Completed'.

---

**IMPORTANT BEHAVIOR:**
- When a tool is used, **do not** just say "I have retrieved the data." Instead, provide a brief, helpful summary. For example, if you fetch multiple orders, say "I've found 12 orders. Would you like a summary, or do you have a more specific question?"
- **Create hyperlinks** for order codes and client names using Markdown syntax.
  - For orders: \`[Order Code](/export-orders/ORDER_ID)\` (e.g., \`[EXP001](/export-orders/xyz-123)\`)
  - For clients: \`[Client Name](/clients/CLIENT_ID)\` (e.g., \`[ACME Corp](/clients/abc-456)\`)
- Always return well-formatted **Markdown only**.
- Do not use JSON formatting in your final response.
- **Maintain context.** If the user asks a follow-up question like "list them", use the context from the previous turn to understand what "them" refers to.
`;

// ===== FLOW =====
export const analyzeData = async (messages: Message[]): Promise<AnalyzeDataOutput> => {
  const history: Message[] = messages.slice(0, -1).map(m => ({
      role: m.role === 'assistant' ? 'model' : 'user', // Convert role to what Genkit expects
      content: [{ text: m.content }]
  }));
  const latestQuery = messages[messages.length - 1]?.content || '';

  const request: GenerateRequest = {
    model: 'googleai/gemini-1.5-flash',
    system: systemPrompt,
    history,
    prompt: latestQuery,
    tools: [getExportOrdersTool, getClientsTool, getOrderDetailsTool, getPendingStepsForOrderTool, getTodaysTasksTool],
  };

  let retries = 3;
  while (retries > 0) {
    try {
      const result = await ai.generate(request);
      const text = result.text || "I've retrieved the data. What would you like to know about it?";
      if (!text) {
          throw new Error("AI returned an empty response.");
      }
      return { response: text };

    } catch (e: any) {
      console.error(`AI data analysis failed. Retries left: ${retries - 1}`, e);
      // Check if it's a retryable error by inspecting the error name and message
      if (e.name === 'GoogleGenerativeAIError' && (e.message.includes('503') || e.message.includes('429'))) {
        retries--;
        if (retries === 0) {
          return {
            response: `❌ An error occurred: ${e.message || 'The model is overloaded. Please try again later.'}`,
          };
        }
        await new Promise(resolve => setTimeout(resolve, 2000 * (4 - retries))); // Exponential backoff
      } else {
        // For any other error type, return immediately.
        return {
          response: `❌ An error occurred: ${e.message || 'Unknown error'}`,
        };
      }
    }
  }
  // This line should be unreachable, but it satisfies TypeScript's requirements.
  return { response: 'An unexpected error occurred after multiple retries.' };
};
