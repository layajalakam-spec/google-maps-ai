import React, { useState } from 'react';
import { ArrowRight, Compass } from 'lucide-react';
import {
  DEMO_ROUTE_TEMPLATES,
  HERO_BANNER_IMAGE,
  type DemoRouteTemplate,
} from '../lib/demo-data.ts';

interface MediaImageProps {
  src: string;
  alt: string;
  className?: string;
}

function MediaImage({ src, alt, className = '' }: MediaImageProps) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div
        className={`bg-gradient-to-br from-slate-200 via-slate-100 to-blue-50 flex items-center justify-center ${className}`}
        aria-label={alt}
      >
        <Compass className="w-8 h-8 text-slate-400" aria-hidden="true" />
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}

interface DemoShowcaseProps {
  onSelectTemplate: (template: DemoRouteTemplate) => void;
  onFocusPlanner: () => void;
}

export function DemoShowcase({
  onSelectTemplate,
  onFocusPlanner,
}: DemoShowcaseProps) {
  return (
    <div className="space-y-6">
      {/* Compact Editorial Hero Banner */}
      <div className="relative rounded-2xl overflow-hidden border border-slate-200 bg-slate-900 min-h-[200px] md:min-h-[220px] flex items-end">
        <MediaImage
          src={HERO_BANNER_IMAGE}
          alt="Scenic coastal highway winding along sunlit cliffs"
          className="absolute inset-0 w-full h-full object-cover"
        />
        <div
          className="absolute inset-0 bg-gradient-to-t from-slate-950/85 via-slate-950/45 to-slate-950/15"
          aria-hidden="true"
        />
        <div className="relative z-10 p-6 md:p-8 flex flex-col md:flex-row md:items-end justify-between gap-4 w-full">
          <div className="max-w-2xl">
            <h1 className="text-2xl md:text-3xl font-semibold text-white tracking-tight">
              Plan grounded road trips with live maps
            </h1>
            <p className="text-sm text-slate-200 mt-1.5 leading-relaxed max-w-xl">
              Describe your destination, budget, and pace. Our travel agent
              retrieves verified Google Maps places, calculates real driving
              routes, and refines day-by-day itineraries conversationally.
            </p>
          </div>
          <button
            type="button"
            onClick={onFocusPlanner}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-slate-900 bg-white rounded-lg hover:bg-slate-100 transition-colors whitespace-nowrap shrink-0 w-fit"
          >
            Start planning
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Curated Demo Sample Routes */}
      <div>
        <div className="flex items-baseline justify-between gap-4 mb-3">
          <h2 className="text-sm font-semibold text-slate-900">
            Sample road trips (Demo Mode templates)
          </h2>
          <span className="text-xs text-slate-500">
            Load instantly to explore itineraries &amp; routes
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {DEMO_ROUTE_TEMPLATES.map((tpl) => (
            <button
              key={tpl.id}
              type="button"
              onClick={() => onSelectTemplate(tpl)}
              className="group text-left bg-white border border-slate-200 rounded-xl overflow-hidden hover:border-slate-300 hover:shadow-sm transition-all flex flex-col"
            >
              <div className="aspect-[4/3] w-full overflow-hidden bg-slate-100">
                <MediaImage
                  src={tpl.imageUrl}
                  alt={tpl.title}
                  className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                />
              </div>
              <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                <div>
                  <div className="text-xs text-slate-500 mb-1 tabular-nums">
                    {tpl.durationDays} days · {tpl.distanceKm} km · ${tpl.budgetUsd}
                  </div>
                  <h3 className="text-sm font-semibold text-slate-900 leading-snug">
                    {tpl.title}
                  </h3>
                  <p className="text-xs text-slate-600 mt-1 line-clamp-2">
                    {tpl.summary}
                  </p>
                </div>
                <div className="text-xs font-medium text-blue-700 inline-flex items-center gap-1">
                  Open in planner
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </div>
              </div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
