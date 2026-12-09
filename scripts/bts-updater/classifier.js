const KPOP = /(k-?pop|hybe|big hit|army|bangtan|방탄|jungkook|jung kook|jimin|suga|agust d|j-?hope|taehyung|namjoon|seokjin|hoseok|yoongi|weverse)/i;
const IS_BTS = /\bBTS\b|방탄소년단|bangtan/i;

// "RM" y "V" distinguen mayúsculas (si no, "rm" o una "v" suelta coincidirían); sus nombres reales no.
const anyOf = (...res) => ({ test: (t) => res.some((re) => re.test(t)) });

// Siempre como palabra completa: "Jin" no debe coincidir con "Jinseop", ni "RM" con "perform"
const MEMBERS = {
  RM: anyOf(/\bRM\b/, /namjoon|남준/i),
  Jin: /\bJin\b|seokjin|김석진|(?<![가-힣])진(?![가-힣])/i,
  Suga: /\bsuga\b|agust d|yoongi|슈가/i,
  'J-Hope': /\bj-?hope\b|hoseok|제이홉/i,
  Jimin: /\bjimin\b|지민/i,
  V: anyOf(/\bV\b(?=['’]s\b| of\b| de BTS|\s*\(|\s*[-–:|])|^V\b/, /taehyung|태형|뷔/i),
  'Jung Kook': /jung ?kook|정국/i,
};

export function isBtsRelated(text) {
  return IS_BTS.test(text) && KPOP.test(text);
}

/**
 * Para los canales oficiales (HYBE LABELS publica a todos sus grupos):
 * solo se acepta si el TÍTULO menciona a BTS o a un miembro, como palabra completa.
 * La descripción no cuenta, porque los créditos traen nombres sueltos ("Lee Jinseop").
 */
export function isBtsTitle(title) {
  return IS_BTS.test(title) || Object.values(MEMBERS).some((re) => re.test(title));
}

export function categoryOf(text) {
  if (/(concierto|gira|tour|concert|fan ?meeting|festival|entradas|tickets|boletas|stadium|estadio)/i.test(text)) return 'concert';
  if (/(álbum|album|sencillo|single|comeback|lanzamiento|release|video musical|music video|\bMV\b|teaser)/i.test(text)) return 'release';
  return 'news';
}

export function membersOf(text) {
  const found = Object.entries(MEMBERS).filter(([, re]) => re.test(text)).map(([n]) => n);
  return found.length ? found : ['BTS'];
}
