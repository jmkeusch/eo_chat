import { tool } from 'ai';
import { z } from 'zod';

// Interface matching the Azure AI Search response structure
interface AzureSearchResponse {
  '@odata.context': string;
  '@odata.count': number;
  '@search.answers'?: Array<{
    key: string;
    text: string;
    highlights: string;
    score: number;
  }>;
  value: Array<{
    '@search.score': number;
    '@search.rerankerScore'?: number;
    '@search.captions'?: Array<{
      text: string;
      highlights: string;
    }>;
    chunk_id: string;
    parent_id: string;
    chunk: string;
    title: string;
    document_number: string;
    type: string;
    publication_date: string;
    signing_date: string;
    subtype: string;
    html_url: string;
    pdf_url: string;
    full_text_xml_url: string;
    [key: string]: any; // For any additional fields
  }>;
}

// Transforms Azure search results to our application's format
function transformAzureSearchResults(azureResponse: AzureSearchResponse, query: string) {
  // Combine answers and values to get the most relevant results
  const results = [];
  
  // First add the top answers if available (they're usually the most relevant)
  if (azureResponse['@search.answers'] && azureResponse['@search.answers'].length > 0) {
    results.push(
      ...azureResponse['@search.answers'].map(answer => ({
        id: answer.key,
        title: 'Top Answer', // Since answers don't have titles, we use a generic one
        content: answer.text,
        score: answer.score,
        metadata: {
          highlights: answer.highlights,
        }
      }))
    );
  }
  
  // Then add the regular search results
  if (azureResponse.value && azureResponse.value.length > 0) {
    results.push(
      ...azureResponse.value.map(item => {
        // Extract a caption if available, otherwise use a portion of the chunk
        const caption = item['@search.captions'] && item['@search.captions'].length > 0
          ? item['@search.captions'][0].text
          : item.chunk.substring(0, 250) + '...';
          
        // Use the highest score available
        const score = item['@search.rerankerScore'] || item['@search.score'];
        
        return {
          id: item.chunk_id,
          title: item.title,
          content: caption,
          score: score,
          metadata: {
            documentNumber: item.document_number,
            type: item.type,
            subtype: item.subtype,
            publicationDate: new Date(item.publication_date).toLocaleDateString(),
            signingDate: new Date(item.signing_date).toLocaleDateString(),
            url: item.html_url,
            pdfUrl: item.pdf_url,
          }
        };
      })
    );
  }
  
  // Sort by score (higher scores first)
  results.sort((a, b) => b.score - a.score);
  
  return {
    results,
    total: azureResponse['@odata.count'] || results.length,
    query
  };
}

export const getSearchResults = tool({
  description: 'Search for quals data and return the most relevant results',
  parameters: z.object({
    query: z.string().describe('The search query'),
    limit: z.number().default(3).describe('The maximum number of results to return'),
  }),
  execute: async ({ query, limit }) => {
    try {
      // Set up the Azure Search API endpoint and key
      const AZURE_SEARCH_ENDPOINT = process.env.AZURE_SEARCH_ENDPOINT || 'https://your-search-service.search.windows.net';
      const AZURE_SEARCH_KEY = process.env.AZURE_SEARCH_API_KEY || '';
      const AZURE_SEARCH_INDEX = process.env.AZURE_SEARCH_INDEX || 'presidential-documents-vector';
      
      // Make the request to Azure AI Search
      const response = await fetch(`${AZURE_SEARCH_ENDPOINT}/indexes/${AZURE_SEARCH_INDEX}/docs/search?api-version=2023-11-01`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'api-key': AZURE_SEARCH_KEY,
        },
        body: JSON.stringify({
          search: query,
          top: limit * 2, // Fetch more results than needed to ensure quality
          queryType: 'semantic',
          semanticConfiguration: 'default',
          answers: 'extractive',
          count: true,
          // Additional parameters can be added as needed
        }),
      });
      
      if (!response.ok) {
        const errorText = await response.text();
        console.error('Azure Search API error:', errorText);
        throw new Error(`Azure Search API returned ${response.status}: ${errorText}`);
      }
      
      const azureSearchData: AzureSearchResponse = await response.json();
      
      // Transform the Azure response to our application's format
      const transformedResults = transformAzureSearchResults(azureSearchData, query);
      
      // Limit the results to the requested number
      transformedResults.results = transformedResults.results.slice(0, limit);
      
      return transformedResults;
    } catch (error) {
      console.error('Error searching for quals data:', error);
      
      // If in development or testing environment and the Azure Search is not configured,
      // return mock data instead of failing
      if (process.env.NODE_ENV === 'development' || !process.env.AZURE_SEARCH_API_KEY) {
        console.log('Using mock data since Azure Search is not configured');
        return {
          results: [
            {
              id: '1',
              title: 'Executive Order on Reductions in Force',
              content: 'Agency Heads shall promptly undertake preparations to initiate large-scale reductions in force (RIFs), consistent with applicable law, and to separate from Federal service temporary employees and reemployed annuitants working in areas that will likely be subject to the RIFs.',
              score: 0.95,
              metadata: {
                documentNumber: '2025-02762',
                type: 'Presidential Document',
                subtype: 'Executive Order',
                publicationDate: '2025-02-14',
                signingDate: '2025-02-11',
                url: 'https://www.federalregister.gov/documents/2025/02/14/2025-02762/implementing-the-presidents-department-of-government-efficiency-workforce-optimization-initiative',
              },
            },
            {
              id: '2',
              title: 'Reevaluating and Realigning United States Foreign Aid',
              content: 'The United States foreign aid industry and bureaucracy are not aligned with American interests and in many cases antithetical to American values. They serve to destabilize world peace by promoting ideas in foreign countries that are directly inverse to harmonious and stable relations internal to and among countries.',
              score: 0.88,
              metadata: {
                documentNumber: '2025-02091',
                type: 'Presidential Document',
                subtype: 'Executive Order',
                publicationDate: '2025-01-30',
                signingDate: '2025-01-20',
                url: 'https://www.federalregister.gov/documents/2025/01/30/2025-02091/reevaluating-and-realigning-united-states-foreign-aid',
              },
            },
            {
              id: '3',
              title: 'Executive Order on Infrastructure Investment',
              content: 'All agencies shall immediately pause the disbursement of funds appropriated through the Inflation Reduction Act of 2022 (Public Law 117-169) or the Infrastructure Investment and Jobs Act (Public Law 117-58), including but not limited to funds for electric vehicle charging stations made available through the National Electric Vehicle Infrastructure Formula Program.',
              score: 0.78,
              metadata: {
                documentNumber: '2025-01956',
                type: 'Presidential Document',
                subtype: 'Executive Order',
                publicationDate: '2025-01-29',
                signingDate: '2025-01-20',
                url: 'https://www.federalregister.gov/documents/2025/01/29/2025-01956/unleashing-american-energy',
              },
            },
          ],
          total: 3,
          query: query,
        };
      }
      
      throw new Error('Failed to search for quals data');
    }
  },
}); 