
'use server';

/**
 * @fileOverview Determines when certain information must be included in the document based on the type of Export order being used.
 *
 * - reasoningForFieldInclusion - A function that handles the reasoning process for field inclusion.
 * - ReasoningForFieldInclusionInput - The input type for the reasoningForFieldInclusion function.
 * - ReasoningForFieldInclusionOutput - The return type for the reasoningForFieldInclusion function.
 */

import {ai} from '@/ai/genkit';
import {z} from 'genkit';

const ReasoningForFieldInclusionInputSchema = z.object({
  exportOrderType: z.string().describe('The type of export order (e.g., Export, LC Payment, Clearance).'),
  availableFields: z.array(z.string()).describe('A list of available data fields that can be included in the document.'),
  documentType: z.string().describe('The type of document being generated (e.g., Commercial Invoice, Packing List).'),
});
export type ReasoningForFieldInclusionInput = z.infer<typeof ReasoningForFieldInclusionInputSchema>;

const ReasoningForFieldInclusionOutputSchema = z.object({
  fieldsToInclude: z.array(z.string()).describe('A list of data fields that should be included in the document based on the export order type and document type.'),
  reasoning: z.string().describe('The reasoning behind the inclusion of each field.'),
});
export type ReasoningForFieldInclusionOutput = z.infer<typeof ReasoningForFieldInclusionOutputSchema>;

export async function reasoningForFieldInclusion(input: ReasoningForFieldInclusionInput): Promise<ReasoningForFieldInclusionOutput> {
  return reasoningForFieldInclusionFlow(input);
}

const prompt = ai.definePrompt({
  name: 'reasoningForFieldInclusionPrompt',
  input: {schema: ReasoningForFieldInclusionInputSchema},
  output: {schema: ReasoningForFieldInclusionOutputSchema},
  prompt: `You are an AI assistant specialized in export documentation. Your task is to determine which data fields are most relevant for a given document type and export order.

Given the following information:

Export Order Type: {{{exportOrderType}}}
Available Fields: {{join availableFields ", "}}
Document Type: {{{documentType}}}

Based on the Document Type and Export Order Type, recommend the essential fields from the 'Available Fields' list.

For example, a 'Commercial Invoice' should almost always include the client's name, financial details (like totalAmount, currency), and the 'items' table for a detailed breakdown of goods. A 'Packing List' might not need financial details but would require the 'items' table and shipping terms. A 'Certificate of Origin' focuses on the goods themselves, so 'items' is critical.

Return the list of fields to include and a brief justification for your choices.

Example Response:
{
  "fieldsToInclude": ["clientName", "poNumber", "totalAmount", "currency", "items"],
  "reasoning": "For a Commercial Invoice, it is critical to include client and financial details, as well as a detailed list of items being sold."
}

Ensure that your response is a valid JSON object that matches the schema ReasoningForFieldInclusionOutputSchema.`
});

const reasoningForFieldInclusionFlow = ai.defineFlow(
  {
    name: 'reasoningForFieldInclusionFlow',
    inputSchema: ReasoningForFieldInclusionInputSchema,
    outputSchema: ReasoningForFieldInclusionOutputSchema,
  },
  async (input) => {
    let retries = 3;
    while (retries > 0) {
      try {
        const {output} = await prompt(input);
        if (output) {
          return output;
        }
        throw new Error("AI response was empty.");
      } catch (error: any) {
        console.error(`Reasoning AI call failed. Retries left: ${retries - 1}`, error.message);
        if (error.message.includes('429') || error.message.includes('503')) {
          retries--;
          if (retries === 0) throw new Error('Failed to get reasoning after multiple retries due to service unavailability.');
          await new Promise(resolve => setTimeout(resolve, 2000 * (4 - retries))); // Exponential backoff
        } else {
            throw new Error(`Failed to get reasoning: ${error.message}`);
        }
      }
    }
    // This path should be unreachable, but it satisfies TypeScript's requirement for a return path.
    throw new Error('Exited retry loop unexpectedly.');
  }
);
