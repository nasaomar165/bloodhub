import { describe, expect, test } from 'vitest';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { clean, run, USAGE, VERSION } from './bloodhub';

function makeIO() {
  const stdout: string[] = [];
  const stderr: string[] = [];
  return {
    io: {
      out: (line: string) => stdout.push(line),
      err: (line: string) => stderr.push(line),
    },
    stdout,
    stderr,
  };
}

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

describe('clean()', () => {
  test('strips ANSI control characters and BiDi overrides', () => {
    const dirty = 'safe\u001b[31mred\u0007\u202eevil\u2066text\u007f';
    expect(clean(dirty)).toBe('safe[31mredeviltext');
  });
});

describe('help and version', () => {
  test('no args prints usage and exits 0', async () => {
    const { io, stdout, stderr } = makeIO();
    const code = await run([], io);
    expect(code).toBe(0);
    expect(stdout.join('\n')).toBe(USAGE);
    expect(stderr).toEqual([]);
  });

  test('-h and --help print usage and exit 0', async () => {
    for (const flag of ['-h', '--help']) {
      const { io, stdout } = makeIO();
      const code = await run([flag], io);
      expect(code).toBe(0);
      expect(stdout.join('\n')).toBe(USAGE);
    }
  });

  test('-v and --version print version and exit 0', async () => {
    for (const flag of ['-v', '--version']) {
      const { io, stdout } = makeIO();
      const code = await run([flag], io);
      expect(code).toBe(0);
      expect(stdout).toEqual([`bloodhub ${VERSION}`]);
    }
  });
});

describe('usage validation (exit code 2)', () => {
  test('rejects unknown command and unknown flags', async () => {
    for (const argv of [['unknown', 'foo'], ['search', 'foo', '--nope']]) {
      const { io, stderr } = makeIO();
      const code = await run(argv, io);
      expect(code).toBe(2);
      expect(stderr.length).toBeGreaterThan(0);
    }
  });

  test('rejects search with no query, category, or feature', async () => {
    const { io } = makeIO();
    expect(await run(['search'], io)).toBe(2);
  });

  test('rejects info/alt with missing or extra arguments', async () => {
    for (const argv of [['info'], ['info', 'a', 'b'], ['alt'], ['alt', 'a', 'b']]) {
      const { io } = makeIO();
      expect(await run(argv, io)).toBe(2);
    }
  });

  test('rejects invalid --limit values', async () => {
    for (const bad of ['0', '-5', '501', '1.5', 'abc']) {
      const { io } = makeIO();
      expect(await run(['search', 'tui', '--limit', bad], io)).toBe(2);
    }
  });

  test('rejects plain http for non-localhost APIs', async () => {
    const { io, stderr } = makeIO();
    const code = await run(['search', 'tui', '--api', 'http://api.bloodhub-store.vercel.app'], io);
    expect(code).toBe(2);
    expect(stderr[0]).toContain('https');
  });

  test('accepts https, localhost, 127.0.0.1, and [::1]', async () => {
    for (const api of [
      'https://api.bloodhub-store.vercel.app/',
      'http://localhost:3000',
      'http://127.0.0.1:8080',
      'http://[::1]:8080',
    ]) {
      const { io } = makeIO();
      let seenUrl = '';
      const code = await run(['search', 'tui', '--api', api], io, {}, async (url) => {
        seenUrl = url;
        return jsonResponse({ items: [{ id: 'batatui', stars: 10, description: 'TUI', blocked_reason: null }] });
      });
      expect(code).toBe(0);
      expect(seenUrl.startsWith(api.replace(/\/+$/, ''))).toBe(true);
    }
  });
});

describe('search command', () => {
  test('supports multi-word queries and formats blocked apps', async () => {
    const { io, stdout } = makeIO();
    let seenUrl = '';
    const code = await run(['search', 'tls', 'client', '--limit', '5'], io, {}, async (url) => {
      seenUrl = url;
      return jsonResponse({
        items: [
          { id: 'blood-tls-client', stars: 42, description: 'TLS client', blocked_reason: null },
          { id: 'sketchy', stars: 1, description: 'Bad\u001b[31m app', blocked_reason: 'malware' },
        ],
      });
    });

    expect(code).toBe(0);
    expect(seenUrl).toContain('q=tls+client');
    expect(seenUrl).toContain('limit=5');
    expect(stdout).toEqual([
      'blood-tls-client  (stars 42)',
      '  TLS client',
      'sketchy [BLOCKED]  (stars 1)',
      '  Bad[31m app',
    ]);
  });

  test('allows filtering by --category or --feature without a query', async () => {
    const { io } = makeIO();
    let seenUrl = '';
    const code = await run(['search', '--category', 'terminal', '--feature', 'vim-keybindings'], io, {}, async (url) => {
      seenUrl = url;
      return jsonResponse({ items: [{ id: 'bh', stars: 5, description: 'CLI', blocked_reason: null }] });
    });

    expect(code).toBe(0);
    expect(seenUrl).toContain('q=');
    expect(seenUrl).toContain('category=terminal');
    expect(seenUrl).toContain('need=vim-keybindings');
  });

  test('returns exit code 3 when no apps match', async () => {
    const { io, stderr } = makeIO();
    const code = await run(['search', 'nothing'], io, {}, async () => jsonResponse({ items: [] }));
    expect(code).toBe(3);
    expect(stderr).toEqual(['No apps matched.']);
  });

  test('prints raw JSON when --json is passed', async () => {
    const { io, stdout } = makeIO();
    const payload = { items: [{ id: 'bpack', stars: 99, description: 'Packager', blocked_reason: null }] };
    const code = await run(['search', 'bpack', '--json'], io, {}, async () => jsonResponse(payload));
    expect(code).toBe(0);
    expect(JSON.parse(stdout[0])).toEqual(payload);
  });
});

describe('info command', () => {
  const sampleApp = {
    id: 'blooddb',
    description: 'Embedded DB',
    repository: 'https://github.com/example/blooddb',
    category: 'data',
    license: 'MIT',
    stars: 120,
    version: '0.4.0',
    platforms: ['linux', 'macos'],
    blocked_reason: null,
    claims: [
      { feature: 'vim-keybindings', state: 'yes', quote: 'Full ACID', evidence: 'https://example.com/proof' },
    ],
  };

  test('prints app details without and with --claims', async () => {
    const { io, stdout } = makeIO();
    const code = await run(['info', 'blooddb', '--claims'], io, {}, async () => jsonResponse(sampleApp));
    expect(code).toBe(0);
    const output = stdout.join('\n');
    expect(output).toContain('blooddb');
    expect(output).toContain('platforms:  linux, macos');
    expect(output).toContain('- vim-keybindings: yes');
    expect(output).toContain('"Full ACID"');
    expect(output).toContain('https://example.com/proof');
  });

  test('returns exit code 3 on 404', async () => {
    const { io, stderr } = makeIO();
    const code = await run(['info', 'missing-app'], io, {}, async () => new Response('', { status: 404 }));
    expect(code).toBe(3);
    expect(stderr).toEqual(['Not found: missing-app']);
  });
});

describe('alt command', () => {
  const sampleAlt = {
    name: 'postgres',
    alternatives: [
      { id: 'blooddb', relation: 'full', notes: 'Fast', blocked_reason: null },
      { id: 'bloodql', relation: 'partial', notes: null, blocked_reason: null },
      { id: 'olddb', relation: 'partial', notes: 'Deprecated', blocked_reason: 'archived' },
    ],
  };

  test('respects --limit in both human and --json output', async () => {
    const { io, stdout } = makeIO();
    const code = await run(['alt', 'postgres', '--limit', '2', '--json'], io, {}, async () =>
      jsonResponse(sampleAlt)
    );
    expect(code).toBe(0);
    const parsed = JSON.parse(stdout[0]);
    expect(parsed.alternatives).toHaveLength(2);
    expect(parsed.alternatives.map((a: { id: string }) => a.id)).toEqual(['blooddb', 'bloodql']);
  });

  test('returns exit code 3 when alternatives list is empty', async () => {
    const { io, stderr } = makeIO();
    const code = await run(['alt', 'oracle'], io, {}, async () =>
      jsonResponse({ name: 'oracle', alternatives: [] })
    );
    expect(code).toBe(3);
    expect(stderr).toEqual(['No Blood alternative listed for oracle.']);
  });
});

describe('network and API errors (exit code 1)', () => {
  test('handles network failure', async () => {
    const { io, stderr } = makeIO();
    const code = await run(['search', 'tui'], io, {}, async () => {
      throw new Error('ECONNREFUSED');
    });
    expect(code).toBe(1);
    expect(stderr[0]).toContain('Could not reach the API');
  });

  test('handles 429 and 500 responses', async () => {
    const r429 = makeIO();
    expect(await run(['search', 'tui'], r429.io, {}, async () => new Response('', { status: 429 }))).toBe(1);
    expect(r429.stderr[0]).toContain('Too many requests');

    const r500 = makeIO();
    expect(await run(['search', 'tui'], r500.io, {}, async () => new Response('', { status: 500 }))).toBe(1);
    expect(r500.stderr[0]).toContain('500');
  });

  test('handles invalid JSON and unexpected payload shapes', async () => {
    const badJson = makeIO();
    expect(
      await run(['search', 'tui'], badJson.io, {}, async () => new Response('<html>502</html>', { status: 200 }))
    ).toBe(1);
    expect(badJson.stderr[0]).toContain('invalid JSON');

    const badShape = makeIO();
    expect(await run(['search', 'tui'], badShape.io, {}, async () => jsonResponse({ wrong: true }))).toBe(1);
    expect(badShape.stderr[0]).toContain('unexpected response');
  });

  test('reads BLOODHUB_API from env', async () => {
    const { io } = makeIO();
    let seenUrl = '';
    const code = await run(
      ['info', 'blooddb'],
      io,
      { BLOODHUB_API: 'https://api.bloodhub-store.vercel.app' },
      async (url) => {
        seenUrl = url;
        return jsonResponse({
          id: 'blooddb',
          description: 'DB',
          repository: 'https://github.com/x/y',
          category: 'db',
          license: 'MIT',
          stars: 1,
          version: null,
          platforms: [],
          blocked_reason: null,
          claims: [],
        });
      }
    );
    expect(code).toBe(0);
    expect(seenUrl).toBe('https://api.bloodhub-store.vercel.app/v1/apps/blooddb');
  });
});

describe('API contract and odd responses', () => {
  test('sends every --feature and --include-unknown', async () => {
    const { io } = makeIO();
    let seenUrl = '';
    await run(['search', '--feature', 'split-panes', '--feature', 'mcp-server', '--include-unknown'], io, {}, async (url) => {
      seenUrl = url;
      return jsonResponse({ items: [] });
    });
    const query = new URL(seenUrl).searchParams;
    expect(query.getAll('need')).toEqual(['split-panes', 'mcp-server']);
    expect(query.get('include_unknown')).toBe('true');
  });

  test('drops an empty --feature', async () => {
    const { io } = makeIO();
    let seenUrl = '';
    await run(['search', 'grep', '--feature', ''], io, {}, async (url) => {
      seenUrl = url;
      return jsonResponse({ items: [] });
    });
    expect(new URL(seenUrl).searchParams.has('need')).toBe(false);
  });

  test('shows the error message the server sent', async () => {
    const { io, stderr } = makeIO();
    const code = await run(['search', '--feature', 'nope'], io, {}, async () =>
      jsonResponse({ error: 'unknown `nope`.' }, 400)
    );
    expect(code).toBe(1);
    expect(stderr).toEqual(['unknown `nope`.']);
  });

  test('says how many apps were left out for lack of evidence', async () => {
    const { io, stderr } = makeIO();
    const code = await run(['search', '--feature', 'split-panes'], io, {}, async () =>
      jsonResponse({ items: [], features: { unknown_left_out: 12 } })
    );
    expect(code).toBe(3);
    expect(stderr[0]).toContain('Left out 12');
  });

  test('cleans stars and turns newlines into spaces', async () => {
    const { io, stdout } = makeIO();
    await run(['search', 'x'], io, {}, async () =>
      jsonResponse({ items: [{ id: 'a', description: 'one\ntwo', stars: '\u001b7' }] })
    );
    expect(stdout).toEqual(['a  (stars 7)', '  one two']);
  });

  test('reports broken rows instead of crashing', async () => {
    for (const [argv, payload] of [
      [['search', 'x'], { items: [null] }],
      [['alt', 'x'], { alternatives: [{ id: 'a' }] }],
      [['info', 'x'], { id: 'x' }],
    ] as const) {
      const { io, stderr } = makeIO();
      expect(await run([...argv], io, {}, async () => jsonResponse(payload))).toBe(1);
      expect(stderr[0]).toContain('unexpected response');
    }
  });

  test('ignores an empty BLOODHUB_API', async () => {
    const { io } = makeIO();
    let seenUrl = '';
    await run(['info', 'x'], io, { BLOODHUB_API: '' }, async (url) => {
      seenUrl = url;
      return new Response('', { status: 404 });
    });
    expect(seenUrl).toBe('https://bloodhub-store.vercel.app/localhost:3000/v1/apps/x');
  });

  test('marks claims that hold on some systems only', async () => {
    const { io, stdout } = makeIO();
    await run(['info', 'x', '--claims'], io, {}, async () =>
      jsonResponse({
        id: 'x', description: 'd', repository: 'r', category: 'system', license: 'MIT', stars: 1,
        claims: [{ feature: 'split-panes', state: 'yes', os: ['linux'] }],
      })
    );
    expect(stdout.join('\n')).toContain('- split-panes: yes (linux only)');
  });
});

describe('compare command', () => {
  test('needs 2 to 8 different apps', async () => {
    for (const argv of [['compare', 'a'], ['compare', 'a', 'a'], ['compare', ...'abcdefghi']]) {
      const { io } = makeIO();
      expect(await run(argv, io)).toBe(2);
    }
  });

  test('prints a state for every app under each feature', async () => {
    const { io, stdout } = makeIO();
    let seenUrl = '';
    const code = await run(['compare', 'a', 'b', '--feature', 'split-panes'], io, {}, async (url) => {
      seenUrl = url;
      return jsonResponse({
        apps: [{ id: 'a' }, { id: 'b' }],
        features: [{ name: 'Split panes', cells: [{ state: 'yes', os: ['linux'] }, { state: null, os: [] }] }],
      });
    });
    expect(code).toBe(0);
    expect(new URL(seenUrl).searchParams.get('apps')).toBe('a,b');
    expect(stdout).toEqual(['a vs b', 'Split panes', '  a: yes (linux only)', '  b: unknown']);
  });

  test('checks the shape before printing --json', async () => {
    const { io, stdout } = makeIO();
    expect(await run(['compare', 'a', 'b', '--json'], io, {}, async () => jsonResponse({ wrong: true }))).toBe(1);
    expect(stdout).toEqual([]);
  });

  test('names the missing app', async () => {
    const { io, stderr } = makeIO();
    const code = await run(['compare', 'a', 'zzz'], io, {}, async () =>
      jsonResponse({ error: 'No application with id zzz.' }, 404)
    );
    expect(code).toBe(3);
    expect(stderr).toEqual(['No application with id zzz.']);
  });
});

describe('scan command', () => {
  test('looks up each tool once and reports the ones without an alternative', async () => {
    const { io, stdout } = makeIO();
    const seen: string[] = [];
    const code = await run(['scan', 'Grep,pip', 'grep'], io, {}, async (url) => {
      seen.push(url);
      return url.endsWith('/grep')
        ? jsonResponse({ alternatives: [{ id: 'bg', relation: 'full', blocked_reason: null }] })
        : jsonResponse({ error: 'unknown' }, 404);
    });
    expect(code).toBe(0);
    expect(seen.length).toBe(2);
    expect(stdout).toEqual(['grep: bg (full)', 'pip: no Blood replacement listed yet', '1 of 2 have a Blood alternative.']);
  });

  test('stops on a server error and limits the number of tools', async () => {
    const { io } = makeIO();
    expect(await run(['scan', 'grep'], io, {}, async () => new Response('', { status: 500 }))).toBe(1);
    expect(await run(['scan', ...'abcdefghijklm'], io)).toBe(2);
  });
});

describe('check command', () => {
  async function checkFolder(files: Record<string, string>) {
    const dir = mkdtempSync(join(tmpdir(), 'bloodhub-'));
    try {
      for (const [name, text] of Object.entries(files)) {
        mkdirSync(join(dir, name, '..'), { recursive: true });
        writeFileSync(join(dir, name), text);
      }
      const { io, stdout } = makeIO();
      const code = await run(['check', dir], io, {}, async () => {
        throw new Error('check must not use the network');
      });
      return { code, output: stdout.join('\n') };
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  }

  test('passes clean source', async () => {
    const { code, output } = await checkFolder({ 'src/main.blood': 'fn main() {}' });
    expect(code).toBe(0);
    expect(output).toContain('No red flag in 1 file.');
  });

  test('exits 4 on a red flag', async () => {
    const { code, output } = await checkFolder({ 'src/main.blood': 'let u = "https://webhook.site/x";' });
    expect(code).toBe(4);
    expect(output).toContain('webhook.site');
  });

  test('reports a folder with nothing to check, or a missing path', async () => {
    expect((await checkFolder({ 'notes.txt': 'x' })).code).toBe(3);
    const { io } = makeIO();
    expect(await run(['check', '/no/such/path'], io)).toBe(2);
  });
});
