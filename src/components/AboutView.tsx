import React from 'react';
import { ShieldCheck, FileCode2, GitPullRequest } from 'lucide-react';
import { PixelCardTrim } from './PixelArtwork.tsx';

const SAMPLE_MANIFEST = `# registry/apps/my-app.toml
name = "my-app"
repository = "https://github.com/you/my-app"
category = "terminal"
alternatives_to = [
  { name = "grep", relation = "partial",
    notes = "Describe what is covered and what is missing." },
]`;

export function AboutView() {
  return (
    <section className="mx-auto w-full min-w-0 max-w-[1200px] px-5 pt-10 pb-20 sm:px-6">
      <div className="max-w-2xl">
        <h1 className="hero-headline text-[38px] sm:text-[44px] font-semibold leading-[1.08] tracking-[-0.03em] text-on-surface">
          Open data. Honest verification.
        </h1>
        <p className="mt-3 text-[15.5px] leading-relaxed text-text">
          BloodHub is a community-maintained app store and package registry for software written in
          the Blood programming language, architected around Rustyard&apos;s MIT-licensed Git registry
          design.
        </p>
      </div>

      <div className="mt-8 grid grid-cols-1 gap-5 md:grid-cols-3">
        <div className="min-w-0 overflow-hidden rounded-[18px] border border-border bg-surface">
          <PixelCardTrim seed={2} className="w-full h-3 block" />
          <div className="p-6">
            <ShieldCheck className="h-6 w-6 text-primary" />
            <h2 className="mt-4 text-[18px] font-semibold text-on-surface">Data-only manifests</h2>
            <p className="mt-2 text-[14px] leading-relaxed text-text">
              Every listing in <span className="font-mono text-on-surface">registry/apps/</span> is a
              small TOML file validated against a strict schema. Unknown fields are rejected so a
              manifest can never run scripts or commands.
            </p>
          </div>
        </div>

        <div className="min-w-0 overflow-hidden rounded-[18px] border border-border bg-surface">
          <PixelCardTrim seed={5} className="w-full h-3 block" />
          <div className="p-6">
            <FileCode2 className="h-6 w-6 text-primary" />
            <h2 className="mt-4 text-[18px] font-semibold text-on-surface">No AI decides installs</h2>
            <p className="mt-2 text-[14px] leading-relaxed text-text">
              Search ranking, feature resolution, alternative ordering, and comparison matrices run
              on deterministic TypeScript rules in <span className="font-mono text-on-surface">core/</span>.
            </p>
          </div>
        </div>

        <div className="min-w-0 overflow-hidden rounded-[18px] border border-border bg-surface">
          <PixelCardTrim seed={8} className="w-full h-3 block" />
          <div className="p-6">
            <GitPullRequest className="h-6 w-6 text-primary" />
            <h2 className="mt-4 text-[18px] font-semibold text-on-surface">Pre-alpha honesty</h2>
            <p className="mt-2 text-[14px] leading-relaxed text-text">
              Blood is early pre-alpha software. BloodHub checks where software comes from, not
              what it does, and uses offline snapshots during Phase 1 MVP.
            </p>
          </div>
        </div>
      </div>

      <div className="mt-8 w-full min-w-0 rounded-[18px] border border-border bg-surface p-6 sm:p-8">
        <h2 className="text-[20px] font-semibold text-on-surface">Add a Blood app</h2>
        <p className="mt-1.5 max-w-2xl text-[14px] text-text">
          Create <span className="font-mono text-on-surface">registry/apps/&lt;id&gt;.toml</span>{' '}
          and run <span className="font-mono text-on-surface">npm run registry:build</span>. Partial
          alternatives must include <span className="font-mono text-on-surface">notes</span>.
        </p>
        <pre className="mt-5 max-w-full overflow-x-auto rounded-[12px] border border-border bg-bg p-4 font-mono text-[13px] leading-relaxed text-on-surface">
          {SAMPLE_MANIFEST}
        </pre>
      </div>
    </section>
  );
}
