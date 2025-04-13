'use client';

import cx from 'classnames';
import { useState } from 'react';
import { ExternalLink, FileText } from 'lucide-react';

export interface SearchResult {
  id: string;
  title: string;
  content: string;
  score: number;
  metadata?: {
    highlights?: string;
    documentNumber?: string;
    type?: string;
    subtype?: string;
    publicationDate?: string;
    signingDate?: string;
    url?: string;
    pdfUrl?: string;
    [key: string]: any;
  };
}

export interface SearchResponse {
  results: SearchResult[];
  total: number;
  query: string;
}

export function SearchResults({
  searchResponse,
  maxResults = 3,
}: {
  searchResponse: SearchResponse;
  maxResults?: number;
}) {
  const [expandedResult, setExpandedResult] = useState<string | null>(null);
  
  // Limit the number of results to display
  const displayResults = searchResponse.results.slice(0, maxResults);

  const toggleExpand = (id: string) => {
    if (expandedResult === id) {
      setExpandedResult(null);
    } else {
      setExpandedResult(id);
    }
  };

  // Helper function to render HTML content safely
  const renderHighlights = (content: string) => {
    return { __html: content.replace(/<em>/g, '<span class="bg-yellow-200 text-black px-0.5 rounded">').replace(/<\/em>/g, '</span>') };
  };

  if (!displayResults.length) {
    return null;
  }

  return (
    <div className="flex flex-col gap-4 max-w-[650px]">
      <div className="text-sm text-gray-500">
        Showing top {displayResults.length} results for &quot;{searchResponse.query}&quot; (from {searchResponse.total} total matches)
      </div>
      
      {displayResults.map((result) => (
        <div
          key={result.id}
          className={cx(
            'flex flex-col gap-2 rounded-2xl p-4 skeleton-bg',
            'bg-blue-50 border border-blue-100 hover:border-blue-200 transition-all',
            {
              'shadow-md': expandedResult === result.id,
              'cursor-pointer': true,
            }
          )}
          onClick={() => toggleExpand(result.id)}
        >
          <div className="flex flex-row justify-between items-start">
            <div className="font-medium text-blue-900">{result.title}</div>
            <div className="text-xs text-blue-500 bg-blue-50 px-2 py-1 rounded-full">
              {Math.round(result.score * 100)}% match
            </div>
          </div>

          {/* Show highlighted content if available, otherwise regular content */}
          {result.metadata?.highlights ? (
            <div 
              className={cx(
                'text-sm text-gray-700',
                {
                  'line-clamp-2': expandedResult !== result.id,
                  'line-clamp-none': expandedResult === result.id
                }
              )}
              dangerouslySetInnerHTML={renderHighlights(result.metadata.highlights)}
            />
          ) : (
            <div 
              className={cx(
                'text-sm text-gray-700',
                {
                  'line-clamp-2': expandedResult !== result.id,
                  'line-clamp-none': expandedResult === result.id
                }
              )}
            >
              {result.content}
            </div>
          )}
          
          {result.metadata && Object.keys(result.metadata).length > 0 && expandedResult === result.id && (
            <div className="mt-3 pt-3 border-t border-gray-200">
              <div className="text-xs text-gray-500 grid grid-cols-2 gap-2 mb-2">
                {result.metadata.documentNumber && (
                  <div className="flex items-center gap-1">
                    <span className="font-medium">Document:</span> {result.metadata.documentNumber}
                  </div>
                )}
                {result.metadata.type && (
                  <div className="flex items-center gap-1">
                    <span className="font-medium">Type:</span> {result.metadata.type}
                  </div>
                )}
                {result.metadata.subtype && (
                  <div className="flex items-center gap-1">
                    <span className="font-medium">Subtype:</span> {result.metadata.subtype}
                  </div>
                )}
                {result.metadata.publicationDate && (
                  <div className="flex items-center gap-1">
                    <span className="font-medium">Published:</span> {result.metadata.publicationDate}
                  </div>
                )}
                {result.metadata.signingDate && (
                  <div className="flex items-center gap-1">
                    <span className="font-medium">Signed:</span> {result.metadata.signingDate}
                  </div>
                )}
              </div>
              
              {/* Document links */}
              {(result.metadata.url || result.metadata.pdfUrl) && (
                <div className="flex gap-2 mt-2">
                  {result.metadata.url && (
                    <a
                      href={result.metadata.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={(e) => e.stopPropagation()}
                      className="text-xs flex items-center gap-1 text-blue-600 hover:text-blue-800 bg-white px-2 py-1 rounded border border-blue-200 hover:border-blue-400"
                    >
                      <ExternalLink size={12} /> View Online
                    </a>
                  )}
                  {result.metadata.pdfUrl && (
                    <a
                      href={result.metadata.pdfUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={(e) => e.stopPropagation()}
                      className="text-xs flex items-center gap-1 text-red-600 hover:text-red-800 bg-white px-2 py-1 rounded border border-red-200 hover:border-red-400"
                    >
                      <FileText size={12} /> PDF
                    </a>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      ))}
    </div>
  );
} 