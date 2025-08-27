
import { config } from 'dotenv';
config({ path: '.env.local' });

// This file is used to start Genkit flows in development.
// It is not part of the production build.
import { genkit } from 'genkit';
import { googleAI } from '@genkit-ai/googleai';
import { firebase } from '@genkit-ai/firebase';

// This will load all flows defined in the app.
import './flows/analyze-data-flow';
import './flows/analyze-import-data-flow';
import './flows/analyze-risk-flow';
import './flows/assess-order-flow';
import './flows/get-hs-code-details-flow';
import './flows/reasoning-for-field-inclusion';
import './flows/smart-data-insertion';
// You can add other flow imports here as you create them.

export default genkit({
  plugins: [
    firebase(),
    googleAI(),
  ],
  logLevel: 'debug',
  enableTracingAndMetrics: true,
});
