export function normalizeEmail(value: unknown): string | null {
  if (typeof value !== 'string' || value.length > 320) return null;
  const parts = value.trim().toLowerCase().split('@');
  if (parts.length !== 2) return null;
  const [local, domain] = parts;
  if (
    !/^[a-z0-9.!#$%&'*+/=?^_~{|}\x60-]{1,64}$/.test(local) ||
    local.startsWith('.') || local.endsWith('.') || local.includes('..')
  ) return null;
  if (!/^[\p{L}\p{M}\p{N}.-]+$/u.test(domain)) return null;
  let host: string;
  try {
    host = new URL('https://' + domain).hostname;
  } catch {
    return null;
  }
  const labels = host.split('.');
  if (
    labels.length < 2 || !/[a-z]/.test(labels[labels.length - 1]) ||
    labels.some((label) => !/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(label))
  ) return null;
  const email = local + '@' + host;
  return email.length <= 254 ? email : null;
}

type Answer = { type: number; data: string };
type Lookup = (host: string, type: 'MX' | 'A' | 'AAAA') => Promise<Answer[] | null>;

const lookup: Lookup = async (host, type) => {
  const url = new URL('https://cloudflare-dns.com/dns-query');
  url.searchParams.set('name', host);
  url.searchParams.set('type', type);
  const response = await fetch(url, {
    headers: { Accept: 'application/dns-json' },
    signal: AbortSignal.timeout(4000),
  });
  if (!response.ok) throw new Error('DNS unavailable');
  const record = await response.json();
  if (record.Status === 3) return null; // NXDOMAIN
  if (record.Status !== 0 || record.TC) throw new Error('DNS incomplete');
  return record.Answer ?? [];
};

export async function mailDomain(host: string, query = lookup): Promise<'valid' | 'invalid' | 'temporary'> {
  try {
    const records = await query(host, 'MX');
    if (!records) return 'invalid';
    const mx = records.filter((r) => r.type === 15);
    // Null MX explicitly declines mail, even if the domain also hosts a website.
    if (mx.length) {
      return mx.some((r) => /^\d+\s+[a-z0-9-][a-z0-9.-]*$/i.test(r.data.trim())) ? 'valid' : 'invalid';
    }
    // SMTP implicit MX for institutional domains with only address records.
    const results = await Promise.allSettled([query(host, 'A'), query(host, 'AAAA')]);
    if (
      results.some((r) => r.status === 'fulfilled' && r.value?.some((a) => a.type === 1 || a.type === 28))
    ) return 'valid';
    return results.some((r) => r.status === 'rejected') ? 'temporary' : 'invalid';
  } catch {
    return 'temporary';
  }
}
