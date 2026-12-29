export type CheckOutcome = 'pass' | 'human' | 'fail';

export interface CheckResult {
  check: 'flags';
  outcome: CheckOutcome;
  detail: string;
  findings: string[];
  missed: string[];
  files_read: number;
}

export const MAX_FILE_BYTES = 2_000_000;
export const BLOB_THRESHOLD = 2000;

const EXFIL = [
  'pastebin.com/raw',
  'webhook.site',
  'requestbin',
  'pipedream.net',
  'transfer.sh',
  'ngrok-free.app',
  'ngrok.io',
  'oast.fun',
  'interact.sh',
];

const CHAT = [
  'discord.com/api/webhooks',
  'discordapp.com/api/webhooks',
  'api.telegram.org/bot',
  'hooks.slack.com/services',
];

const SEND = [
  'http.get',
  'http.post',
  'http.fetch',
  'net.tcp',
  'net.udp',
  'TcpStream',
  'UdpSocket',
  'reqwest',
  'ureq::',
  'curl::',
  'fetch(',
];

const SECRETS = [
  'Login Data',
  'logins.json',
  'key4.db',
  'wallet.dat',
  '.aws/credentials',
  '.git-credentials',
  'login.keychain',
  'nkbihfbeogaeaoehlefnkodbefgpgknn',
  'Local Storage/leveldb',
  'exodus.wallet',
  'electrum/wallets',
  'wallets.ldb',
];

const BUILD_NET = [
  'std::net',
  'std.net',
  'net.tcp',
  'net.udp',
  'TcpStream',
  'UdpSocket',
  'http.get',
  'http.post',
  'reqwest',
  'curl::',
];

const BUILD_SHELL = [
  'Command::new("sh"',
  'Command::new("bash"',
  'Command::new("cmd"',
  'Command::new("powershell"',
  'Command::new("pwsh"',
  'Command::new("curl"',
  'Command::new("wget"',
  'process.exec("sh"',
  'process.exec("bash"',
  'process.exec("curl"',
];

const DECODE_AND_RUN: Array<[string, string[]]> = [
  ['base64 -d', ['| sh', '| bash', '|sh', '|bash']],
  ['base64 --decode', ['| sh', '| bash', '|sh', '|bash']],
  ['FromBase64String', ['iex', 'Invoke-Expression']],
];

const IMAGES = [
  'data:image/',
  'iVBORw0KGgo',
  '/9j/',
  'R0lGOD',
  'UklGR',
  'PHN2Zy',
  'AAABAA',
];

function namesSite(line: string, site: string): boolean {
  const isHost = site.includes('.') && !site.includes('/');
  let offset = 0;
  while (offset < line.length) {
    const idx = line.indexOf(site, offset);
    if (idx === -1) return false;
    const next = line[idx + site.length];
    if (!isHost || !next || !/[a-zA-Z0-9_]/.test(next)) {
      return true;
    }
    offset = idx + site.length;
  }
  return false;
}

function longestBlob(line: string): number {
  let best = 0;
  let run = 0;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line.charCodeAt(i);
    const isB64 =
      (ch >= 48 && ch <= 57) ||
      (ch >= 65 && ch <= 90) ||
      (ch >= 97 && ch <= 122) ||
      ch === 43 ||
      ch === 47 ||
      ch === 61;
    if (isB64) {
      run += 1;
      if (run > best) best = run;
    } else {
      run = 0;
    }
  }
  return best;
}

export function decodeTextGuard(bytes: Uint8Array): { ok: true; texts: string[] } | { ok: false; reason: string } {
  if (bytes.byteLength > MAX_FILE_BYTES) {
    return { ok: false, reason: 'too large' };
  }
  const utf8Decoder = new TextDecoder('utf-8', { fatal: false });
  if (bytes.length >= 2 && bytes[0] === 0xff && bytes[1] === 0xfe) {
    const leDecoder = new TextDecoder('utf-16le', { fatal: false });
    return { ok: true, texts: [leDecoder.decode(bytes.subarray(2)), utf8Decoder.decode(bytes)] };
  }
  if (bytes.length >= 2 && bytes[0] === 0xfe && bytes[1] === 0xff) {
    const be = new Uint8Array(bytes.length - 2);
    for (let i = 2; i < bytes.length; i += 2) {
      be[i - 2] = bytes[i + 1] ?? 0;
      be[i - 1] = bytes[i];
    }
    const leDecoder = new TextDecoder('utf-16le', { fatal: false });
    return { ok: true, texts: [leDecoder.decode(be), utf8Decoder.decode(bytes)] };
  }
  for (let i = 0; i < bytes.length; i += 1) {
    if (bytes[i] === 0) return { ok: false, reason: 'not text' };
  }
  return { ok: true, texts: [utf8Decoder.decode(bytes)] };
}

export function scanSourceLines(name: string, text: string, isBuild = false): string[] {
  const lower = name.toLowerCase().replace(/\\/g, '/');
  const isBlood = lower.endsWith('.blood') || lower.endsWith('.rs');
  const fileName = lower.split('/').pop() ?? lower;
  const isScript =
    ['.sh', '.bash', '.ps1', '.bat', '.cmd'].some((ext) => lower.endsWith(ext)) ||
    (!isBlood && fileName.startsWith('install'));
  const runsAtBuild =
    isBuild || (isBlood && (fileName === 'build.blood' || fileName === 'build.rs'));
  const isTestData = ['/tests/', '/benches/', '/fixtures/', '/testdata/', '/test-data/'].some((d) =>
    `/${lower}`.includes(d)
  );
  const sends = isBlood && SEND.some((s) => text.includes(s));
  const namesSecret = isBlood && SECRETS.some((s) => text.includes(s));

  const out: string[] = [];
  const lines = text.split(/\r?\n/);

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    const at = `\`${name}:${i + 1}\``;

    if (isBlood || isScript) {
      const exfil = EXFIL.find((e) => namesSite(line, e));
      if (exfil) out.push(`${at}: sends to ${exfil}`);
    }
    if (sends) {
      const sec = SECRETS.find((s) => line.includes(s));
      if (sec) out.push(`${at}: names a credentials store (${sec}) in code that sends data out`);
    }
    if (namesSecret) {
      const chat = CHAT.find((c) => line.includes(c));
      if (chat) out.push(`${at}: sends to ${chat} from code that names a credentials store`);
    }
    if (runsAtBuild) {
      const bn = BUILD_NET.find((n) => line.includes(n));
      if (bn) out.push(`${at}: reaches the network while compiling (${bn})`);
      const bs = BUILD_SHELL.find((c) => line.includes(c));
      if (bs) out.push(`${at}: starts a shell or downloader while compiling (${bs}...)`);
    }
    if (isScript) {
      const dec = DECODE_AND_RUN.find(([d, runs]) => line.includes(d) && runs.some((r) => line.includes(r)));
      if (dec) out.push(`${at}: runs what it decodes (${dec[0]})`);
    }
    if (isBlood && !isTestData && longestBlob(line) >= BLOB_THRESHOLD && !IMAGES.some((m) => line.includes(m))) {
      out.push(`${at}: a hidden payload? ${BLOB_THRESHOLD}+ characters of base64 or hex`);
    }
  }
  return out;
}

export function scanFiles(files: Array<{ name: string; bytes: Uint8Array; isBuild?: boolean }>): CheckResult {
  const findings: string[] = [];
  const missed: string[] = [];
  let read = 0;

  for (const file of files) {
    const decoded = decodeTextGuard(file.bytes);
    if (!decoded.ok) {
      missed.push(`\`${file.name}\` (${decoded.reason})`);
      continue;
    }
    read += 1;
    for (const text of decoded.texts) {
      findings.push(...scanSourceLines(file.name, text, file.isBuild));
    }
  }

  if (findings.length === 0 && missed.length === 0) {
    return {
      check: 'flags',
      outcome: 'pass',
      detail: `No red flag in ${read} files.`,
      findings,
      missed,
      files_read: read,
    };
  }

  const shownFindings = findings.slice(0, 8);
  const moreFindings = findings.length - shownFindings.length;
  let detail =
    findings.length === 0
      ? `No red flag in ${read} files.`
      : `${shownFindings.join('; ')}${moreFindings > 0 ? `; and ${moreFindings} more` : ''}`;

  if (missed.length > 0) {
    const shownMissed = missed.slice(0, 8);
    const moreMissed = missed.length - shownMissed.length;
    const gap = findings.length === 0 ? ' ' : '. ';
    detail += `${gap}Could not read ${missed.length}: ${shownMissed.join(', ')}${moreMissed > 0 ? ` and ${moreMissed} more` : ''}.`;
  }

  return {
    check: 'flags',
    outcome: 'human',
    detail,
    findings,
    missed,
    files_read: read,
  };
}
