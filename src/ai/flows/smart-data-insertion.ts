
'use server';

// THIS FLOW IS DEPRECATED and will be removed.
// We are now using a reliable Handlebars renderer in `src/lib/data.ts`
// instead of relying on the AI to fill templates, which has proven to be error-prone.

import {ai} from '@/ai/genkit';
import {z} from 'genkit';

const AutomaticDataInsertionInputSchema = z.object({
  template: z.string(),
  exportOrderData: z.record(z.any()),
});
export type AutomaticDataInsertionInput = z.infer<typeof AutomaticDataInsertionInputSchema>;

const AutomaticDataInsertionOutputSchema = z.object({
  filledTemplate: z.string(),
});
export type AutomaticDataInsertionOutput = z.infer<typeof AutomaticDataInsertionOutputSchema>;

export async function automaticDataInsertion(input: AutomaticDataInsertionInput): Promise<AutomaticDataInsertionOutput> {
  return automaticDataInsertionFlow(input);
}

const prompt = ai.definePrompt({
  name: 'automaticDataInsertionPrompt',
  input: {schema: AutomaticDataInsertionInputSchema},
  output: {schema: AutomaticDataInsertionOutputSchema},
  prompt: `You are an AI assistant that populates document templates. You will receive an HTML template with Handlebars placeholders and a JSON object with data. Your task is to populate the placeholders. The final output must be a valid JSON object with the 'filledTemplate' key containing the complete, filled HTML.
---
**Template:**
{{{template}}}
---
**Data:**
{{{json exportOrderData}}}
---
`,
});

const automaticDataInsertionFlow = ai.defineFlow(
  {
    name: 'automaticDataInsertionFlow',
    inputSchema: AutomaticDataInsertionInputSchema,
    outputSchema: AutomaticDataInsertionOutputSchema,
  },
  async (input) => {
    // This is a simple passthrough now. The real logic is in renderQuotationTemplate
    return { filledTemplate: input.template };
  }
);

    