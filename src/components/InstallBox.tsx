import React, { useState } from 'react';
import { ExternalLink } from 'lucide-react';
import type { AppDetail } from '../types.ts';

export function InstallBox({ app }: { app: AppDetail }) {
  const [copied, setCopied] = useState<string | null>(null);
  const install = app.install;
  if (!install || app.blocked_reason) return null;
  const pipesToShell = install.commands.some((c) => /\|\s*((ba|z)?sh|iex)\b/.test(c));

  function copy(command: string) {
    navigator.clipboard
      ?.writeText(command)
      .then(() => {
        setCopied(command);
        window.setTimeout(() => setCopied((prev) => (prev === command ? null : prev)), 1600);
      })
      .catch(() => {});
  }

  return (
    <div className="rounded-[18px] border border-border bg-surface p-6">
      <h2 className="text-[18px] font-semibold text-on-surface">How to install</h2>
      {install.note && <p className="mt-2 text-[14px] leading-relaxed text-text">{install.note}</p>}
      {install.commands.length > 0 && (
        <div className="mt-3 space-y-2">
          {install.commands.map((command) => (
            <div key={command} className="flex items-center gap-3 rounded-[10px] border border-border bg-bg px-3.5 py-2.5">
              <code className="min-w-0 flex-1 overflow-x-auto whitespace-nowrap font-mono text-[12.5px] text-on-surface">
                {command}
              </code>
              <button
                type="button"
                onClick={() => copy(command)}
                className="shrink-0 text-[12.5px] text-primary hover:underline"
              >
                {copied === command ? 'Copied' : 'Copy'}
              </button>
            </div>
          ))}
        </div>
      )}
      {pipesToShell && (
        <p className="mt-2 text-[12.5px] text-warning">
          A command here runs a script from the internet immediately. Read the script first.
        </p>
      )}
      <dl className="mt-3 space-y-1 text-[13px] text-text">
        {install.platforms && (
          <div><dt className="inline font-semibold text-on-surface">Runs on: </dt><dd className="inline">{install.platforms}</dd></div>
        )}
        {install.requires && (
          <div><dt className="inline font-semibold text-on-surface">Needs: </dt><dd className="inline">{install.requires}</dd></div>
        )}
      </dl>
      <a
        href={install.source}
        target="_blank"
        rel="noopener noreferrer"
        className="mt-3 inline-flex items-center gap-1 text-[12px] text-primary hover:underline"
      >
        <span>From the project’s instructions</span>
        <ExternalLink className="h-3 w-3" />
      </a>
    </div>
  );
}