
'use server';
/**
 * @fileOverview An AI agent that analyzes an export order for potential risks.
 *
 * - analyzeRisk - A function that handles the risk analysis process.
 * - AnalyzeRiskInput - The input type for the analyzeRisk function.
 * - AnalyzeRiskOutput - The return type for the analyzeRisk function.
 */

import {ai} from '@/ai/genkit';
import {z} from 'genkit';
import type { ExportOrderWithClient } from '@/lib/types';


const AnalyzeRiskInputSchema = z.object({
  id: z.string(),
  orderCode: z.string(),
  status: z.string(),
  clientName: z.string(),
  destinationCountry: z.string(),
  goodsType: z.string(),
  data: z.record(z.any()),
}).describe("The data for a single export order to be analyzed for risks.");
export type AnalyzeRiskInput = z.infer<typeof AnalyzeRiskInputSchema>;

const AnalyzeRiskOutputSchema = z.object({
  overallRiskLevel: z.enum(["Low", "Medium", "High"]).describe("The overall assessed risk level for this order."),
  riskSummary: z.string().describe("A brief, one or two-sentence summary of the main risk factors."),
  recommendedActions: z.array(z.string()).describe("A list of concrete, actionable steps the user should take to mitigate the identified risks and optimize logistics."),
});
export type AnalyzeRiskOutput = z.infer<typeof AnalyzeRiskOutputSchema>;

export async function analyzeRisk(input: ExportOrderWithClient): Promise<AnalyzeRiskOutput> {
  const analysisInput: AnalyzeRiskInput = {
    id: input.id,
    orderCode: input.orderCode,
    status: input.status,
    clientName: input.client?.name || 'Unknown Client',
    destinationCountry: input.destinationCountry,
    goodsType: input.goodsType,
    data: input.data
  };
  return analyzeRiskFlow(analysisInput);
}

const prompt = ai.definePrompt({
  name: 'analyzeRiskPrompt',
  input: {schema: AnalyzeRiskInputSchema},
  output: {schema: AnalyzeRiskOutputSchema},
  model: 'googleai/gemini-1.5-flash',
  prompt: `You are a world-class export compliance and logistics expert. Your task is to analyze the provided export order data for potential risks and provide actionable logistics recommendations.

- Order Data: {{{json .}}}

Analyze the data based on the following criteria:
1.  **Data Completeness:** Are critical fields like HS codes, item weights, or payment terms missing? Is the information consistent?
2.  **Country-Specific Risks:** Does the destination country ({{destinationCountry}}) have notoriously strict customs or specific documentation requirements that need special attention? (e.g., requirements for legalization, specific certificates of conformity, pre-shipment inspections).
3.  **Goods-Specific Risks:** Is the type of goods ({{goodsType}}) often subject to inspection or require special permits (e.g., food products, chemicals, dual-use technology)?
4.  **Logistics Optimization:** Based on the destination country, provide practical logistics advice.
    *   **Nearest Ports:** Recommend the most logical Sea Port, Air Port, and/or Land Border Port for the destination.
    *   **Shipping Lines:** Suggest 2-3 suitable shipping lines or air freight carriers for the route.
    *   **Document Requirements:** Explicitly list any special documents needed for {{destinationCountry}} (e.g., "SASO Certificate for Saudi Arabia", "EUR.1 for EU trade").
5.  **Value & Payment:** Is the declared value unusually low? Are the payment terms risky (e.g., 100% after delivery)?

Based on your analysis, provide a response in the specified JSON format:
-   **overallRiskLevel**: Assign a risk level. "High" for major issues (e.g., likely to be stopped at customs), "Medium" for potential issues that need verification, "Low" for standard orders with complete data.
-   **riskSummary**: Briefly explain your reasoning for the assigned risk level.
-   **recommendedActions**: Provide a clear, actionable checklist for the user. Each action should be a specific step they can take to mitigate risk or a piece of logistics advice. Include your port, shipping line, and documentation recommendations here.

Example for a Medium Risk order to Saudi Arabia with missing weights:
-   **overallRiskLevel**: "Medium"
-   **riskSummary**: "The order is going to Saudi Arabia, which has strict import regulations, and critical data like item net/gross weights are missing, which is required for the packing list and customs declarations."
-   **recommendedActions**: [
        "Update all line items with accurate Net Weight and Gross Weight.",
        "Ensure the SASO Certificate of Conformity is obtained before shipment.",
        "Nearest Sea Port: Jeddah Islamic Port (JIP). Nearest Air Port: King Abdulaziz International Airport (JED).",
        "Recommended Shipping Lines: Maersk, Hapag-Lloyd, or MSC for sea freight.",
        "Double-check that the Commercial Invoice and Certificate of Origin will be legalized by the required authorities."
    ]

Now, analyze the provided order data and return your risk assessment.`,
});

const analyzeRiskFlow = ai.defineFlow(
  {
    name: 'analyzeRiskFlow',
    inputSchema: AnalyzeRiskInputSchema,
    outputSchema: AnalyzeRiskOutputSchema,
  },
  async input => {
    let retries = 3;
    while (retries > 0) {
      try {
        const {output} = await prompt(input);
        if (!output) {
          throw new Error("AI risk analysis failed to produce an output.");
        }
        return output;
      } catch (error: any) {
        console.error(`Risk analysis attempt failed. Retries left: ${retries - 1}`, error);
        if (error.name === 'GoogleGenerativeAIError' && (error.message.includes('429') || error.message.includes('503'))) {
          retries--;
          if (retries === 0) throw new Error('Failed to get risk analysis after multiple retries due to service unavailability.');
          await new Promise(resolve => setTimeout(resolve, 2000 * (4 - retries))); // Exponential backoff
        } else {
          // For any other error, re-throw immediately.
          throw new Error(`AI analysis failed: ${error.message}`);
        }
      }
    }
     // This line should be unreachable if the logic is correct, but it satisfies TypeScript's requirements.
    throw new Error('Exited retry loop unexpectedly.');
  }
);
