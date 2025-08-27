
'use server';
/**
 * @fileOverview An AI agent that fetches the Arabic description for a given HS Code.
 *
 * - getHsCodeDetails - A function that fetches details for an HS code.
 * - GetHsCodeDetailsOutput - The return type for the getHsCodeDetails function.
 */

import {ai} from '@/ai/genkit';
import {z} from 'genkit';

// In a real application, this would likely be a tool calling an external API or database.
// For this demo, we'll use a prompt to simulate the lookup.

const GetHsCodeDetailsOutputSchema = z.object({
  arabicDescription: z.string().describe("The official Arabic description for the provided HS Code, based on the Egyptian Customs Tariff."),
});
export type GetHsCodeDetailsOutput = z.infer<typeof GetHsCodeDetailsOutputSchema>;

export async function getHsCodeDetails(hsCode: string): Promise<GetHsCodeDetailsOutput> {
  return getHsCodeDetailsFlow(hsCode);
}

const prompt = ai.definePrompt({
  name: 'getHsCodeDetailsPrompt',
  input: {schema: z.string()},
  output: {schema: GetHsCodeDetailsOutputSchema},
  prompt: `You are an expert customs clearance agent with deep knowledge of the Egyptian Customs Tariff.
Your task is to provide the official Arabic description for a given Harmonized System (HS) code.

HS Code: {{{.}}}

Based on this HS Code, return the corresponding Arabic description.
For example, if the HS Code is 8517.12, the Arabic description might be "هواتف الهواتف الخلوية أو الشبكات اللاسلكية الأخرى".

Return ONLY the JSON object with the 'arabicDescription' field.
`,
});

const getHsCodeDetailsFlow = ai.defineFlow(
  {
    name: 'getHsCodeDetailsFlow',
    inputSchema: z.string(),
    outputSchema: GetHsCodeDetailsOutputSchema,
  },
  async (hsCode) => {
    const {output} = await prompt(hsCode);
    return output!;
  }
);
