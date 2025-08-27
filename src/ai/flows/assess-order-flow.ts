
'use server';
/**
 * @fileOverview An AI agent that assesses a completed export order and provides feedback.
 *
 * - assessOrder - A function that handles the order assessment process.
 * - AssessOrderInput - The input type for the assessOrder function.
 * - AssessOrderOutput - The return type for the assessOrder function.
 */

import {ai} from '@/ai/genkit';
import {z} from 'genkit';

const AssessOrderInputSchema = z.object({
  id: z.string(),
  orderCode: z.string(),
  status: z.string(),
  lastUpdated: z.string(),
  clientName: z.string(),
  destinationCountry: z.string(),
  goodsType: z.string(),
  data: z.record(z.any()),
  generatedDocuments: z.array(z.object({
    fileName: z.string(),
    docType: z.string(),
    versionType: z.string(),
  })),
  uploadedDocuments: z.array(z.object({
    name: z.string(),
    type: z.string(),
    uploadedAt: z.string(),
  })),
}).describe("The full data object for a single export order.");
export type AssessOrderInput = z.infer<typeof AssessOrderInputSchema>;

const AssessOrderOutputSchema = z.object({
  whatWentWell: z.array(z.string()).describe("A list of positive aspects or efficient steps in the order process."),
  areasForImprovement: z.array(z.string()).describe("A list of areas where the process could be improved for future orders."),
  overallSummary: z.string().describe("A brief, overall summary of the assessment."),
});
export type AssessOrderOutput = z.infer<typeof AssessOrderOutputSchema>;

// The wrapper function will take the full type from the app.
export async function assessOrder(input: AssessOrderInput): Promise<AssessOrderOutput> {
  return assessOrderFlow(input);
}

const prompt = ai.definePrompt({
  name: 'assessOrderPrompt',
  input: {schema: AssessOrderInputSchema},
  output: {schema: AssessOrderOutputSchema},
  prompt: `You are an expert export process analyst. Your task is to review the provided export order data and provide a concise assessment.
The order has been completed. Analyze the entire lifecycle of the order based on the data provided.

- Order Data: {{{json .}}}

Based on this data, provide an assessment covering:
1.  **What Went Well**: Identify positive aspects. For example, were critical documents like the Proforma Invoice and Sales Order generated? Were key milestones like payment and shipping recorded?
2.  **Areas for Improvement**: Identify potential issues or areas for future optimization. For example, are there significant delays between key dates (e.g., a long time between 'Payment Received' and 'SO Generated')? Is a critical document like a 'Proof of Payment' or 'Final Scan' not uploaded? Is there missing information that would typically be present in the data fields?
3.  **Overall Summary**: A very brief, one or two-sentence summary of your findings.

Focus on actionable insights. Be concise and professional.

Example for 'What Went Well': "The Sales Order was generated promptly after payment was received, and the ETD/ETA were recorded."
Example for 'Areas for Improvement': "No final scanned documents were uploaded to this order, which could pose a risk for compliance and record-keeping. There was also a significant 15-day delay between client confirmation and PI generation."
Example for 'Overall Summary': "The order was processed with key documents generated, but final compliance documentation is missing and there were some initial delays."

Now, analyze the provided order data and return your assessment in the specified JSON format.`,
});

const assessOrderFlow = ai.defineFlow(
  {
    name: 'assessOrderFlow',
    inputSchema: AssessOrderInputSchema,
    outputSchema: AssessOrderOutputSchema,
  },
  async input => {
    const {output} = await prompt(input);
    return output!;
  }
);
