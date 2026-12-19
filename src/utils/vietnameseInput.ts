export type ToneKey = 's' | 'f' | 'r' | 'x' | 'j' | 'z';

// Index order: [plain, acute(s), grave(f), hook(r), tilde(x), dot(j)]
const VOWEL_TABLE: Record<string, [string, string, string, string, string, string]> = {
  a: ['a', 'á', 'à', 'ả', 'ã', 'ạ'],
  ă: ['ă', 'ắ', 'ằ', 'ẳ', 'ẵ', 'ặ'],
  â: ['â', 'ấ', 'ầ', 'ẩ', 'ẫ', 'ậ'],
  e: ['e', 'é', 'è', 'ẻ', 'ẽ', 'ẹ'],
  ê: ['ê', 'ế', 'ề', 'ể', 'ễ', 'ệ'],
  i: ['i', 'í', 'ì', 'ỉ', 'ĩ', 'ị'],
  o: ['o', 'ó', 'ò', 'ỏ', 'õ', 'ọ'],
  ô: ['ô', 'ố', 'ồ', 'ổ', 'ỗ', 'ộ'],
  ơ: ['ơ', 'ớ', 'ờ', 'ở', 'ỡ', 'ợ'],
  u: ['u', 'ú', 'ù', 'ủ', 'ũ', 'ụ'],
  ư: ['ư', 'ứ', 'ừ', 'ử', 'ữ', 'ự'],
  y: ['y', 'ý', 'ỳ', 'ỷ', 'ỹ', 'ỵ'],
};

const TONE_INDEX: Record<Exclude<ToneKey, 'z'>, number> = {
  s: 1,
  f: 2,
  r: 3,
  x: 4,
  j: 5,
};

const CHAR_TO_META = new Map<string, { base: string; tone: number; upper: boolean }>();
for (const [base, forms] of Object.entries(VOWEL_TABLE)) {
  forms.forEach((ch, tone) => {
    CHAR_TO_META.set(ch, { base, tone, upper: false });
    CHAR_TO_META.set(ch.toUpperCase(), { base, tone, upper: true });
  });
}

function getForm(base: string, tone: number, upper: boolean): string {
  const row = VOWEL_TABLE[base];
  if (!row) return base;
  const ch = row[tone] ?? row[0];
  return upper ? ch.toUpperCase() : ch;
}

function splitLastWord(text: string): { prefix: string; word: string } {
  const idx = Math.max(text.lastIndexOf(' '), text.lastIndexOf('\n'), text.lastIndexOf('\t'));
  if (idx < 0) return { prefix: '', word: text };
  return { prefix: text.slice(0, idx + 1), word: text.slice(idx + 1) };
}

function isVowel(ch: string): boolean {
  return CHAR_TO_META.has(ch);
}

function stripToneInWord(word: string): string {
  return Array.from(word)
    .map((ch) => {
      const m = CHAR_TO_META.get(ch);
      return m ? getForm(m.base, 0, m.upper) : ch;
    })
    .join('');
}

function chooseToneTargetIndex(chars: string[]): number {
  const vowelIndices: number[] = [];
  for (let i = 0; i < chars.length; i++) {
    if (isVowel(chars[i])) vowelIndices.push(i);
  }
  if (vowelIndices.length === 0) return -1;

  const lowerWord = chars.join('').toLowerCase();

  // Handle "qu" / "gi" initial clusters so the tone goes on the following vowel
  let filtered = vowelIndices;
  if (lowerWord.startsWith('qu') && vowelIndices.length > 1 && vowelIndices[0] === 1) {
    filtered = vowelIndices.slice(1);
  } else if (lowerWord.startsWith('gi') && vowelIndices.length > 1 && vowelIndices[0] === 1) {
    filtered = vowelIndices.slice(1);
  }

  if (filtered.length === 1) return filtered[0];

  // In Vietnamese "ươ" (e.g. đường, trường, hướng), tone always goes on "ơ"
  for (let i = 0; i < filtered.length - 1; i++) {
    const m1 = CHAR_TO_META.get(chars[filtered[i]]);
    const m2 = CHAR_TO_META.get(chars[filtered[i + 1]]);
    if (m1?.base === 'ư' && m2?.base === 'ơ') {
      return filtered[i + 1];
    }
  }

  // Prioritize ê, â, ă, ô, ơ, ư
  for (const idx of filtered) {
    const m = CHAR_TO_META.get(chars[idx]);
    if (m && ['ă', 'â', 'ê', 'ô', 'ơ', 'ư'].includes(m.base)) {
      return idx;
    }
  }

  const lastVowelPos = filtered[filtered.length - 1];
  const hasTrailingConsonant = lastVowelPos < chars.length - 1;
  if (hasTrailingConsonant || filtered.length >= 3) {
    return filtered[1];
  }
  return filtered[0];
}

export function applyToneToLastWord(text: string, toneKey: ToneKey): string {
  const { prefix, word } = splitLastWord(text);
  if (!word) return text;

  const chars = Array.from(word);
  if (toneKey === 'z') {
    return prefix + stripToneInWord(word);
  }

  const targetTone = TONE_INDEX[toneKey];
  const currentTone = chars.reduce((acc, ch) => {
    const m = CHAR_TO_META.get(ch);
    return m && m.tone > 0 ? m.tone : acc;
  }, 0);

  const cleanChars = Array.from(stripToneInWord(word));
  // Pressing the same tone again toggles it off cleanly
  if (currentTone === targetTone) {
    return prefix + cleanChars.join('');
  }

  const targetIdx = chooseToneTargetIndex(cleanChars);
  if (targetIdx < 0) return text;

  const meta = CHAR_TO_META.get(cleanChars[targetIdx]);
  if (!meta) return text;

  cleanChars[targetIdx] = getForm(meta.base, targetTone, meta.upper);
  return prefix + cleanChars.join('');
}

export function applyTelexKey(text: string, key: string): string {
  const k = key.toLowerCase();
  const { prefix, word } = splitLastWord(text);

  // Tone keys (only transform if current word already has a vowel)
  if (k === 's' || k === 'f' || k === 'r' || k === 'x' || k === 'j' || k === 'z') {
    const hasVowel = Array.from(word).some(isVowel);
    if (!hasVowel) return text + key;

    const currentTone = Array.from(word).reduce((acc, ch) => {
      const m = CHAR_TO_META.get(ch);
      return m && m.tone > 0 ? m.tone : acc;
    }, 0);

    if (k === 'z') {
      return currentTone > 0 ? applyToneToLastWord(text, 'z') : text + key;
    }

    const desiredTone = TONE_INDEX[k];
    if (currentTone === desiredTone) {
      // Undo tone and append literal key (matches familiar Unikey/EVKey Telex feel)
      return prefix + stripToneInWord(word) + key;
    }
    return applyToneToLastWord(text, k);
  }

  // d -> đ
  if (k === 'd' && word.length > 0) {
    const last = word[word.length - 1];
    if (last === 'd' || last === 'D') {
      return prefix + word.slice(0, -1) + (last === 'D' ? 'Đ' : 'đ');
    }
    if (last === 'đ' || last === 'Đ') {
      return prefix + word.slice(0, -1) + (last === 'Đ' ? 'D' : 'd') + key;
    }
  }

  // Circumflex / breve / horn rules
  if (k === 'a' || k === 'e' || k === 'o') {
    const chars = Array.from(word);
    for (let i = chars.length - 1; i >= 0; i--) {
      const m = CHAR_TO_META.get(chars[i]);
      if (!m) continue;
      if (k === 'a' && m.base === 'a') {
        chars[i] = getForm('â', m.tone, m.upper);
        return prefix + chars.join('');
      }
      if (k === 'e' && m.base === 'e') {
        chars[i] = getForm('ê', m.tone, m.upper);
        return prefix + chars.join('');
      }
      if (k === 'o' && m.base === 'o') {
        chars[i] = getForm('ô', m.tone, m.upper);
        return prefix + chars.join('');
      }
      // Undo circumflex on repeated key
      if (
        (k === 'a' && m.base === 'â') ||
        (k === 'e' && m.base === 'ê') ||
        (k === 'o' && m.base === 'ô')
      ) {
        chars[i] = getForm(k, m.tone, m.upper);
        return prefix + chars.join('') + key;
      }
    }
  }

  if (k === 'w') {
    const chars = Array.from(word);
    // Special "uo" -> "ươ"
    for (let i = chars.length - 2; i >= 0; i--) {
      const m1 = CHAR_TO_META.get(chars[i]);
      const m2 = CHAR_TO_META.get(chars[i + 1]);
      if (m1 && m2 && m1.base === 'u' && m2.base === 'o') {
        chars[i] = getForm('ư', m1.tone, m1.upper);
        chars[i + 1] = getForm('ơ', m2.tone, m2.upper);
        return prefix + chars.join('');
      }
    }
    for (let i = chars.length - 1; i >= 0; i--) {
      const m = CHAR_TO_META.get(chars[i]);
      if (!m) continue;
      if (m.base === 'a') {
        chars[i] = getForm('ă', m.tone, m.upper);
        return prefix + chars.join('');
      }
      if (m.base === 'o') {
        chars[i] = getForm('ơ', m.tone, m.upper);
        return prefix + chars.join('');
      }
      if (m.base === 'u') {
        chars[i] = getForm('ư', m.tone, m.upper);
        return prefix + chars.join('');
      }
      if (m.base === 'ă' || m.base === 'ơ' || m.base === 'ư') {
        const plain = m.base === 'ă' ? 'a' : m.base === 'ơ' ? 'o' : 'u';
        chars[i] = getForm(plain, m.tone, m.upper);
        return prefix + chars.join('') + key;
      }
    }
  }

  return text + key;
}
