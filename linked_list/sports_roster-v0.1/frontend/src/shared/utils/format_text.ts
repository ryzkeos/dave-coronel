const MINOR_WORDS = new Set(['to', 'of', 'for', 'and', 'or', 'a', 'an', 'the', 'at', 'in', 'on', 'by', 'with']);

const is_code_like = (word: string) => /[0-9@_/\\:#]/.test(word) || /[a-z]\.[a-z]/i.test(word);

const is_all_caps = (word: string) => /[A-Z]/.test(word) && word === word.toUpperCase();

const capitalize_part = (part: string) => {
  const match = /^([^A-Za-z]*)([a-z][a-z']*)([^A-Za-z]*)$/.exec(part);
  if (!match) return part;
  return match[1] + match[2].charAt(0).toUpperCase() + match[2].slice(1) + match[3];
};

const title_word = (word: string, first: boolean) => {
  if (!word || is_code_like(word) || is_all_caps(word.replace(/[^A-Za-z]/g, '') || 'x')) return word;
  const bare = word.replace(/[^A-Za-z']/g, '').toLowerCase();
  if (!first && MINOR_WORDS.has(bare)) return word;
  return word
    .split('-')
    .map((part) => capitalize_part(part))
    .join('-');
};

const sentences_of = (text: string) => text.split(/(?<=[.!?])\s+/).filter((part) => part.trim().length > 0);

export const format_text = (value: string | null | undefined): string => {
  if (!value) return '';
  const text = value.trim();
  if (!text) return '';
  const sentences = sentences_of(text);
  if (sentences.length >= 3) {
    return sentences
      .map((sentence) => sentence.replace(/[A-Za-z]/, (char) => char.toUpperCase()))
      .join(' ');
  }
  let first = true;
  return text
    .split(/(\s+)/)
    .map((token) => {
      if (/^\s+$/.test(token) || token === '') return token;
      const out = title_word(token, first);
      first = /[:.!?]$/.test(token);
      return out;
    })
    .join('');
};

export const label_of = (value: string | null | undefined) => format_text((value ?? '').replace(/_/g, ' '));
