import React from 'react';
import type { ViewRoute } from '../types.ts';

interface WhyBloodHubProps {
  onNavigate: (route: ViewRoute) => void;
}

type WindowIconVariant = 'search' | 'check' | 'sliders' | 'window' | 'lock' | 'agent';

function PixelWindowIcon({
  variant,
  accent,
}: {
  variant: WindowIconVariant;
  accent: boolean;
}) {
  const barFill = accent ? '#FF3B4E' : '#58555E';
  const lineFill = accent ? '#7A0D18' : '#1E1D20';
  const bodyFill = accent ? '#D6182C' : '#35333A';

  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      shapeRendering="crispEdges"
      className="h-10 w-10 shrink-0"
      aria-hidden="true"
    >
      {/* Window header bar */}
      <rect x="1" y="1" width="22" height="5" fill={barFill} />
      <rect x="1" y="6" width="22" height="1.5" fill={lineFill} />
      {/* Window body */}
      <rect x="1" y="7.5" width="22" height="15.5" fill={bodyFill} />

      {variant === 'search' && (
        <g fill="#FFFFFF">
          <rect x="7" y="10" width="5" height="1.5" />
          <rect x="6" y="11.5" width="1.5" height="4" />
          <rect x="12" y="11.5" width="1.5" height="4" />
          <rect x="7" y="15.5" width="5" height="1.5" />
          <rect x="13" y="16" width="2" height="2" />
          <rect x="14.5" y="17.5" width="2" height="2" />
          <rect x="16" y="19" width="2" height="2" />
        </g>
      )}

      {variant === 'check' && (
        <g fill="#FFFFFF">
          <rect x="6" y="15" width="2" height="2" />
          <rect x="7.5" y="16.5" width="2" height="2" />
          <rect x="9" y="18" width="2" height="2" />
          <rect x="11" y="16" width="2" height="2" />
          <rect x="13" y="14" width="2" height="2" />
          <rect x="15" y="12" width="2" height="2" />
          <rect x="17" y="10" width="2" height="2" />
        </g>
      )}

      {variant === 'sliders' && (
        <g fill="#FFFFFF">
          <rect x="5" y="11.5" width="14" height="1.8" />
          <rect x="11" y="9.8" width="2.4" height="5.2" />
          <rect x="5" y="17" width="14" height="1.8" />
          <rect x="8.5" y="15.3" width="2.4" height="5.2" />
        </g>
      )}

      {variant === 'window' && (
        <g fill="#FFFFFF">
          <rect x="5.5" y="10.5" width="13" height="9" />
          <rect x="7" y="12" width="10" height="1.5" fill={bodyFill} />
          <rect x="7" y="14.5" width="10" height="3.5" fill={bodyFill} />
        </g>
      )}

      {variant === 'lock' && (
        <g fill="#FFFFFF">
          <rect x="9" y="9.5" width="6" height="1.6" />
          <rect x="8.5" y="11" width="1.6" height="3" />
          <rect x="13.9" y="11" width="1.6" height="3" />
          <rect x="6.5" y="14" width="11" height="7" />
          <rect x="11.1" y="16.5" width="1.8" height="2.4" fill={bodyFill} />
        </g>
      )}

      {variant === 'agent' && (
        <g fill="#FFFFFF">
          <rect x="11.1" y="9" width="1.8" height="2" />
          <rect x="6.5" y="11" width="11" height="8" />
          <rect x="5" y="13.5" width="1.5" height="3" />
          <rect x="17.5" y="13.5" width="1.5" height="3" />
          <rect x="8.5" y="13.5" width="2" height="2" fill={bodyFill} />
          <rect x="13.5" y="13.5" width="2" height="2" fill={bodyFill} />
          <rect x="9" y="16.8" width="6" height="1.2" fill={bodyFill} />
        </g>
      )}
    </svg>
  );
}

function CodeChip({ children }: { children: React.ReactNode }) {
  return (
    <code className="rounded-[6px] border border-border bg-bg px-1.5 py-0.5 font-mono text-[12.5px] text-on-surface">
      {children}
    </code>
  );
}

export function WhyBloodHub({ onNavigate }: WhyBloodHubProps) {
  return (
    <section
      aria-labelledby="why-bloodhub-heading"
      className="relative z-10 mx-auto w-full min-w-0 max-w-[1200px] px-5 pt-6 pb-14 sm:px-6 lg:pt-10 lg:pb-20"
    >
      <div>
        <h2
          id="why-bloodhub-heading"
          className="text-[30px] sm:text-[36px] font-semibold tracking-[-0.03em] text-on-surface"
        >
          Why BloodHub
        </h2>
        <p className="mt-2 text-[15.5px] leading-relaxed text-text">
          An open registry for finding and comparing Blood software.{' '}
          <button
            type="button"
            onClick={() => onNavigate({ page: 'about' })}
            className="font-medium text-primary underline underline-offset-4 decoration-primary/70 hover:text-tertiary hover:decoration-tertiary transition-colors"
          >
            Why we built it &rarr;
          </button>
        </p>
      </div>

      <div className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
        <article className="flex flex-col rounded-[16px] border border-border bg-surface p-6 transition-colors hover:border-border-strong">
          <PixelWindowIcon variant="search" accent />
          <h3 className="mt-5 text-[18px] font-semibold tracking-[-0.015em] text-on-surface">
            Search by what you use
          </h3>
          <p className="mt-2.5 text-[14.5px] leading-[1.6] text-text">
            Type <CodeChip>grep</CodeChip>, <CodeChip>pip</CodeChip> or <CodeChip>git</CodeChip>.
            Each match links to the author&apos;s repository and notes whether BloodHub has
            compared the two.
          </p>
        </article>

        <article className="flex flex-col rounded-[16px] border border-border bg-surface p-6 transition-colors hover:border-border-strong">
          <PixelWindowIcon variant="check" accent={false} />
          <h3 className="mt-5 text-[18px] font-semibold tracking-[-0.015em] text-on-surface">
            Checksums, not guesswork
          </h3>
          <p className="mt-2.5 text-[14.5px] leading-[1.6] text-text">
            Release downloads come directly from GitHub with SHA-256 checksums when published.
            Unchecked builds stay explicitly marked as not checked.
          </p>
        </article>

        <article className="flex flex-col rounded-[16px] border border-border bg-surface p-6 transition-colors hover:border-border-strong">
          <PixelWindowIcon variant="sliders" accent />
          <h3 className="mt-5 text-[18px] font-semibold tracking-[-0.015em] text-on-surface">
            Infuse your stack
          </h3>
          <p className="mt-2.5 text-[14.5px] leading-[1.6] text-text">
            Paste the programs you already use to find Blood replacements in the registry, like{' '}
            <CodeChip>dora</CodeChip> for <CodeChip>grep</CodeChip> or <CodeChip>bpip</CodeChip>{' '}
            for <CodeChip>pip</CodeChip>.
          </p>
        </article>

        <article className="flex flex-col rounded-[16px] border border-border bg-surface p-6 transition-colors hover:border-border-strong">
          <PixelWindowIcon variant="window" accent={false} />
          <h3 className="mt-5 text-[18px] font-semibold tracking-[-0.015em] text-on-surface">
            Open registry data
          </h3>
          <p className="mt-2.5 text-[14.5px] leading-[1.6] text-text">
            Every app is a small TOML manifest tracked in Git, keeping unchecked details explicitly
            null. A TypeScript CLI ships today; a Blood one will follow.
          </p>
        </article>

        <article className="flex flex-col rounded-[16px] border border-border bg-surface p-6 transition-colors hover:border-border-strong">
          <PixelWindowIcon variant="lock" accent />
          <h3 className="mt-5 text-[18px] font-semibold tracking-[-0.015em] text-on-surface">
            Private by default
          </h3>
          <p className="mt-2.5 text-[14.5px] leading-[1.6] text-text">
            No account, no telemetry, and no background service. Browse the full snapshot locally and
            check release hashes yourself.
          </p>
        </article>

        <article className="flex flex-col rounded-[16px] border border-border bg-surface p-6 transition-colors hover:border-border-strong">
          <PixelWindowIcon variant="agent" accent />
          <h3 className="mt-5 text-[18px] font-semibold tracking-[-0.015em] text-on-surface">
            Open to agents
          </h3>
          <p className="mt-2.5 text-[14.5px] leading-[1.6] text-text">
            A read-only{' '}
            <button
              type="button"
              onClick={() => onNavigate({ page: 'agents' })}
              className="font-medium text-primary underline underline-offset-4 decoration-primary/70 hover:text-tertiary hover:decoration-tertiary transition-colors"
            >
              MCP server
            </button>
            , a{' '}
            <button
              type="button"
              onClick={() => onNavigate({ page: 'agents' })}
              className="font-medium text-primary underline underline-offset-4 decoration-primary/70 hover:text-tertiary hover:decoration-tertiary transition-colors"
            >
              REST API
            </button>{' '}
            and the whole registry as JSON.
          </p>
        </article>
      </div>
    </section>
  );
}
