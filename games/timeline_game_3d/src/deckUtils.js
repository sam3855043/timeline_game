export function esc(v = '') {
  return String(v).replace(/[&<>"']/g, (c) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  }[c]));
}

/** Year as a number; negative = BC (e.g. -91 is 91 BC). */
export function parseYear(v) {
  const m = String(v ?? '').replace(/^\uFEFF/, '').trim().match(/^-?\d{1,4}/);
  return m ? Number(m[0]) : NaN;
}

export function yearVal(card) {
  return parseYear(card.year);
}

/** "1862 年" or, for BC, "前 91 年". */
export function yearText(cardOrYear) {
  const y = typeof cardOrYear === 'object' ? yearVal(cardOrYear) : parseYear(cardOrYear);
  return y < 0 ? `前 ${-y} 年` : `${y} 年`;
}

export function shuffled(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function parseCSV(text) {
  const rows = [];
  let row = [];
  let cell = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (c === '"' && inQuotes && text[i + 1] === '"') {
      cell += '"';
      i++;
    } else if (c === '"') {
      inQuotes = !inQuotes;
    } else if (c === ',' && !inQuotes) {
      row.push(cell);
      cell = '';
    } else if ((c === '\n' || c === '\r') && !inQuotes) {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(cell);
      if (row.some((x) => x.trim())) rows.push(row);
      row = [];
      cell = '';
    } else {
      cell += c;
    }
  }
  row.push(cell);
  if (row.some((x) => x.trim())) rows.push(row);

  const keys = (rows.shift() || []).map((x) => x.trim().toLowerCase());
  return rows.map((r) => Object.fromEntries(keys.map((k, i) => [k, (r[i] || '').trim()])));
}

function sanitizeHttpUrl(raw) {
  const value = String(raw || '').trim();
  if (!value) return '';
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:' ? value : '';
  } catch {
    return '';
  }
}

export function normalizeDeck(data) {
  if (!Array.isArray(data)) {
    throw new Error('題庫必須是 JSON 陣列');
  }

  const clean = data
    .map((x, i) => ({
      id: `c${i}`,
      category: String(x.category || '其他').trim(),
      title: String(x.title || '').trim(),
      year: parseYear(x.year),
      trivia: String(x.trivia || ''),
      url: sanitizeHttpUrl(x.url),
      imageUrl: sanitizeHttpUrl(x.imageUrl || x.image_url || x.image),
      logoUrl: sanitizeHttpUrl(x.logoUrl || x.logo_url),
    }))
    .filter((x) => x.title && Number.isFinite(x.year) && x.year !== 0);

  if (clean.length < 8) {
    throw new Error('有效題目至少需要 8 張（需有 title 和 year）');
  }
  return clean;
}

export function logoFor(card) {
  if (card.logoUrl) return card.logoUrl;
  const t = card.title.toLowerCase();
  const rules = [
    [/台灣證券交易所|證交所|台股/, 'twse.com.tw'],
    [/台積電|tsmc/, 'tsmc.com'],
    [/apple/, 'apple.com'],
    [/nvidia|輝達/, 'nvidia.com'],
    [/google/, 'google.com'],
    [/youtube/, 'youtube.com'],
    [/facebook/, 'facebook.com'],
    [/instagram/, 'instagram.com'],
    [/tesla/, 'tesla.com'],
    [/chatgpt|openai/, 'openai.com'],
    [/nasdaq|網路泡沫/, 'nasdaq.com'],
    [/雷曼/, 'lehman.com'],
    [/亞洲金融風暴/, 'imf.org'],
    [/black monday|黑色星期一/, 'nyse.com'],
  ];
  const match = rules.find(([re]) => re.test(t));
  return match ? `https://www.google.com/s2/favicons?domain=${match[1]}&sz=128` : '';
}

export function artForCategory(category) {
  if (category === '台股') return '▤';
  if (category === '金融市場') return '⌁';
  if (category === '全球科技') return '◈';
  return '✦';
}
