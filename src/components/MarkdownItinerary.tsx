import React from 'react';
import ReactMarkdown from 'react-markdown';
import { ExternalLink, MessageSquareQuote } from 'lucide-react';
import type { GroundedPlace } from '../types/travel.ts';

function isSafeHref(url: string | undefined): boolean {
  if (!url) return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

interface MarkdownItineraryProps {
  markdown: string;
  groundedPlaces?: GroundedPlace[];
  onQuickSavePlace?: (place: GroundedPlace) => void;
}

export function MarkdownItinerary({
  markdown,
  groundedPlaces = [],
  onQuickSavePlace,
}: MarkdownItineraryProps) {
  return (
    <div className="space-y-4">
      <div className="text-sm text-slate-800 leading-relaxed space-y-2.5 [&_h1]:text-base [&_h1]:font-semibold [&_h1]:text-slate-900 [&_h1]:pt-2 [&_h2]:text-[15px] [&_h2]:font-semibold [&_h2]:text-slate-900 [&_h2]:pt-3 [&_h2]:pb-1 [&_h2]:border-b [&_h2]:border-slate-100 [&_h3]:text-sm [&_h3]:font-semibold [&_h3]:text-slate-900 [&_h3]:pt-2 [&_ul]:list-disc [&_ul]:pl-5 [&_ul]:space-y-1.5 [&_ol]:list-decimal [&_ol]:pl-5 [&_ol]:space-y-1.5 [&_strong]:font-semibold [&_strong]:text-slate-900 [&_blockquote]:bg-amber-50 [&_blockquote]:text-amber-900 [&_blockquote]:border [&_blockquote]:border-amber-200 [&_blockquote]:rounded-lg [&_blockquote]:px-3 [&_blockquote]:py-2 [&_blockquote]:text-xs">
        <ReactMarkdown
          components={{
            a: ({ href, children }) => {
              if (!isSafeHref(href)) {
                return <span>{children}</span>;
              }
              return (
                <a
                  href={href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-blue-700 underline underline-offset-2 hover:text-blue-800"
                >
                  {children}
                </a>
              );
            },
          }}
        >
          {markdown}
        </ReactMarkdown>
      </div>

      {groundedPlaces.length > 0 && (
        <div className="pt-3 border-t border-slate-200">
          <div className="text-xs font-medium text-slate-600 mb-2">
            Verified Google Maps sources ({groundedPlaces.length})
          </div>
          <ul className="divide-y divide-slate-100 border border-slate-200 rounded-lg bg-slate-50/60 overflow-hidden">
            {groundedPlaces.map((place) => (
              <li key={place.url} className="px-3 py-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    {isSafeHref(place.url) ? (
                      <a
                        href={place.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-700 hover:text-blue-900 hover:underline"
                      >
                        <span className="truncate">{place.name}</span>
                        <ExternalLink
                          className="w-3 h-3 shrink-0"
                          aria-hidden="true"
                        />
                      </a>
                    ) : (
                      <span className="text-xs font-medium text-slate-900">
                        {place.name}
                      </span>
                    )}
                    {place.reviewSnippets && place.reviewSnippets.length > 0 && (
                      <div className="mt-1 space-y-1">
                        {place.reviewSnippets.map((snippet, i) => (
                          <p
                            key={i}
                            className="text-[11px] text-slate-600 flex items-start gap-1.5 leading-snug"
                          >
                            <MessageSquareQuote
                              className="w-3 h-3 text-slate-400 shrink-0 mt-0.5"
                              aria-hidden="true"
                            />
                            <span className="line-clamp-2">{snippet}</span>
                          </p>
                        ))}
                      </div>
                    )}
                  </div>
                  {onQuickSavePlace && (
                    <button
                      type="button"
                      onClick={() => onQuickSavePlace(place)}
                      className="text-[11px] font-medium text-slate-600 hover:text-blue-700 whitespace-nowrap shrink-0"
                    >
                      Save
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
