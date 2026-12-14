import type { KanaSoundGroup, KanjiEntry } from './types.ts';

export interface KanaEntry extends KanjiEntry {
  level: 'HIRAGANA' | 'KATAKANA';
  soundGroup: KanaSoundGroup;
  strokes: string[];
  composition?: string;
}

type RawKanaTuple = [
  id: string,
  char: string,
  romaji: string,
  exampleWord: string,
  exampleMeaning: string,
  strokes: string[],
];

type RawDerivedTuple = [
  id: string,
  char: string,
  baseChar: string,
  romaji: string,
  exampleWord: string,
  exampleMeaning: string,
];

type RawYouonTuple = [
  id: string,
  char: string,
  leftChar: string,
  rightBaseChar: string,
  romaji: string,
  exampleWord: string,
  exampleMeaning: string,
];

const DAKUTEN_STROKES = ['M 74 14 L 80 26', 'M 86 12 L 92 24'];
const HANDAKUTEN_STROKES = ['M 82 11 Q 91 11 91 20 Q 91 29 82 29 Q 73 29 73 20 Q 73 11 82 11'];

function transformSvgPath(
  d: string,
  scaleX: number,
  offsetX: number,
  scaleY: number,
  offsetY: number
): string {
  const tokens = d.trim().split(/\s+/);
  const out: string[] = [];
  let expectX = true;
  for (const tok of tokens) {
    if (/^[MLQ]$/i.test(tok)) {
      out.push(tok.toUpperCase());
      expectX = true;
      continue;
    }
    const num = Number(tok);
    if (!Number.isNaN(num)) {
      const scaled = expectX ? num * scaleX + offsetX : num * scaleY + offsetY;
      out.push(String(Math.round(scaled * 10) / 10));
      expectX = !expectX;
    } else {
      out.push(tok);
    }
  }
  return out.join(' ');
}

const HIRAGANA_SEION_TUPLES: RawKanaTuple[] = [
  ['hira-a', 'あ', 'a', 'あめ', 'Hujan', ['M 24 30 Q 48 27 72 25', 'M 46 15 Q 43 48 48 84', 'M 58 40 Q 45 58 34 74 Q 23 82 24 66 Q 28 48 56 46 Q 76 48 74 66 Q 70 80 50 84']],
  ['hira-i', 'い', 'i', 'いぬ', 'Anjing', ['M 28 24 Q 24 56 36 78 Q 42 82 46 68', 'M 66 32 Q 76 48 76 68']],
  ['hira-u', 'う', 'u', 'うみ', 'Laut', ['M 42 18 Q 52 24 58 30', 'M 30 42 Q 52 34 64 44 Q 72 56 54 74 Q 44 82 34 86']],
  ['hira-e', 'え', 'e', 'えき', 'Stasiun', ['M 40 18 Q 50 22 58 26', 'M 26 40 L 66 34 Q 44 58 22 80 Q 42 62 52 72 Q 62 84 80 78']],
  ['hira-o', 'お', 'o', 'おちゃ', 'Teh', ['M 22 34 Q 42 32 60 29', 'M 38 16 L 38 74 Q 38 83 28 77 Q 20 67 38 56 Q 68 48 74 68 Q 74 82 54 84', 'M 68 24 Q 76 30 82 36']],
  ['hira-ka', 'か', 'ka', 'かさ', 'Payung', ['M 20 40 Q 42 34 52 38 Q 58 44 52 72 Q 48 82 40 74', 'M 42 20 Q 34 56 22 80', 'M 68 32 Q 78 44 82 56']],
  ['hira-ki', 'き', 'ki', 'きって', 'Perangko', ['M 26 32 Q 48 28 70 26', 'M 22 50 Q 48 46 74 42', 'M 42 18 Q 52 46 62 66', 'M 32 68 Q 36 82 64 82']],
  ['hira-ku', 'く', 'ku', 'くつ', 'Sepatu', ['M 62 18 Q 42 36 28 50 Q 48 68 68 84']],
  ['hira-ke', 'け', 'ke', 'けしごむ', 'Penghapus', ['M 28 22 Q 24 54 28 80 Q 32 76 38 66', 'M 48 38 Q 64 36 80 34', 'M 66 18 Q 66 58 52 84']],
  ['hira-ko', 'こ', 'ko', 'こども', 'Anak-anak', ['M 30 28 Q 52 24 68 32', 'M 28 62 Q 36 80 72 76']],
  ['hira-sa', 'さ', 'sa', 'さくら', 'Bunga sakura', ['M 24 36 Q 48 32 72 28', 'M 42 18 Q 52 44 62 64', 'M 30 66 Q 36 82 66 82']],
  ['hira-shi', 'し', 'shi', 'しろ', 'Putih', ['M 36 20 Q 34 56 38 74 Q 44 86 68 74 Q 78 66 82 54']],
  ['hira-su', 'す', 'su', 'すし', 'Sushi', ['M 20 32 Q 50 28 78 28', 'M 54 16 L 54 54 Q 54 66 42 66 Q 32 64 36 52 Q 44 42 54 52 Q 58 68 42 86']],
  ['hira-se', 'せ', 'se', 'せかい', 'Dunia', ['M 18 42 Q 48 38 80 36', 'M 64 20 L 62 56 Q 60 66 52 60', 'M 36 24 L 36 68 Q 36 82 72 80']],
  ['hira-so', 'そ', 'so', 'そら', 'Langit', ['M 30 24 L 62 22 L 24 52 L 76 46 Q 46 56 44 72 Q 44 84 68 84']],
  ['hira-ta', 'た', 'ta', 'たまご', 'Telur', ['M 20 34 Q 38 30 52 28', 'M 38 18 Q 30 54 22 82', 'M 54 44 Q 68 42 78 44', 'M 52 70 Q 62 82 80 80']],
  ['hira-chi', 'ち', 'chi', 'ちず', 'Peta', ['M 24 32 Q 48 28 70 28', 'M 46 18 Q 40 42 34 56 Q 56 48 70 58 Q 76 74 44 84']],
  ['hira-tsu', 'つ', 'tsu', 'つき', 'Bulan', ['M 20 42 Q 58 24 76 46 Q 82 68 42 80']],
  ['hira-te', 'て', 'te', 'てがみ', 'Surat', ['M 22 28 Q 52 24 76 24 Q 44 42 42 64 Q 42 82 70 82']],
  ['hira-to', 'と', 'to', 'とけい', 'Jam', ['M 36 20 Q 42 38 48 48', 'M 68 32 Q 42 48 34 66 Q 32 82 72 78']],
  ['hira-na', 'な', 'na', 'なつ', 'Musim panas', ['M 20 34 Q 38 30 50 28', 'M 38 18 Q 30 48 22 72', 'M 60 32 Q 70 36 76 42', 'M 56 48 L 56 74 Q 44 82 36 76 Q 44 68 58 70 Q 68 72 76 78']],
  ['hira-ni', 'に', 'ni', 'にほん', 'Jepang', ['M 28 22 Q 24 52 28 80 Q 32 76 38 66', 'M 48 36 Q 64 34 76 36', 'M 48 68 Q 62 78 78 76']],
  ['hira-nu', 'ぬ', 'nu', 'ぬの', 'Kain', ['M 32 24 Q 33 50 44 71', 'M 60 22 Q 45 50 28 70 Q 22 79 30 76 Q 44 56 62 43 Q 77 43 78 59 Q 77 73 66 78 Q 54 80 54 71 Q 56 63 66 66 Q 74 70 80 78']],
  ['hira-ne', 'ね', 'ne', 'ねこ', 'Kucing', ['M 32 18 L 32 84', 'M 18 38 L 44 33 L 18 68 Q 42 46 60 40 Q 75 38 75 58 Q 75 74 64 78 Q 54 80 54 71 Q 56 64 66 67 Q 74 71 82 78']],
  ['hira-no', 'の', 'no', 'のみもの', 'Minuman', ['M 52 26 Q 48 60 32 72 Q 20 74 22 52 Q 26 28 54 26 Q 78 28 78 54 Q 78 76 52 84']],
  ['hira-ha', 'は', 'ha', 'はな', 'Bunga', ['M 26 22 Q 22 54 26 80 Q 30 74 36 64', 'M 46 38 Q 62 36 78 34', 'M 66 20 L 66 72 Q 54 82 44 76 Q 52 67 66 70 Q 74 72 80 78']],
  ['hira-hi', 'ひ', 'hi', 'ひと', 'Orang', ['M 20 34 Q 32 28 38 26 Q 26 54 32 74 Q 44 86 60 72 Q 70 56 68 28 Q 74 52 84 68']],
  ['hira-fu', 'ふ', 'fu', 'ふね', 'Kapal', ['M 44 18 Q 52 22 56 26', 'M 46 36 Q 58 48 56 64 Q 54 78 40 74', 'M 28 56 Q 22 66 20 74', 'M 68 54 Q 76 64 80 74']],
  ['hira-he', 'へ', 'he', 'へや', 'Kamar', ['M 16 58 Q 32 34 40 36 Q 58 54 84 72']],
  ['hira-ho', 'ほ', 'ho', 'ほん', 'Buku', ['M 26 22 Q 22 54 26 80 Q 30 74 36 64', 'M 46 30 Q 62 28 78 26', 'M 46 48 Q 62 46 76 44', 'M 64 28 L 64 72 Q 52 82 44 76 Q 52 67 64 70 Q 74 72 80 78']],
  ['hira-ma', 'ま', 'ma', 'まど', 'Jendela', ['M 24 30 Q 50 28 74 26', 'M 26 48 Q 50 46 72 44', 'M 52 16 L 52 72 Q 40 82 32 76 Q 40 67 52 70 Q 64 72 74 78']],
  ['hira-mi', 'み', 'mi', 'みず', 'Air', ['M 26 28 Q 46 24 54 26 Q 48 56 42 74 Q 34 84 24 76 Q 22 64 40 60 Q 64 56 80 68', 'M 72 44 Q 68 68 54 84']],
  ['hira-mu', 'む', 'mu', 'むし', 'Serangga', ['M 22 34 Q 44 30 60 28', 'M 42 18 L 42 60 Q 42 72 32 70 Q 26 62 34 53 Q 43 54 44 70 Q 48 82 72 80 Q 82 76 80 62', 'M 68 32 Q 76 38 82 44']],
  ['hira-me', 'め', 'me', 'めがね', 'Kacamata', ['M 31 24 Q 33 50 45 70', 'M 60 22 Q 44 52 27 71 Q 22 79 31 76 Q 48 54 64 42 Q 79 42 78 60 Q 76 76 52 82']],
  ['hira-mo', 'も', 'mo', 'もも', 'Buah persik', ['M 52 16 L 44 66 Q 42 82 60 82 Q 76 80 74 62', 'M 28 34 Q 48 32 66 30', 'M 26 54 Q 48 52 66 50']],
  ['hira-ya', 'や', 'ya', 'やま', 'Gunung', ['M 18 48 Q 52 34 76 44 Q 82 56 68 66 Q 58 71 48 67', 'M 52 21 Q 59 28 62 36', 'M 34 23 Q 42 54 50 84']],
  ['hira-yu', 'ゆ', 'yu', 'ゆき', 'Salju', ['M 26 26 Q 23 52 28 70 Q 32 54 44 42 Q 64 32 76 44 Q 82 58 70 70 Q 54 78 38 70', 'M 52 18 Q 54 52 46 83']],
  ['hira-yo', 'よ', 'yo', 'よる', 'Malam', ['M 50 34 Q 64 32 74 30', 'M 50 18 L 50 70 Q 40 82 30 76 Q 36 66 52 68 Q 64 70 74 78']],
  ['hira-ra', 'ら', 'ra', 'らいおん', 'Singa', ['M 40 18 Q 50 24 56 30', 'M 34 36 Q 30 50 30 60 Q 52 46 70 58 Q 76 74 42 84']],
  ['hira-ri', 'り', 'ri', 'りんご', 'Apel', ['M 32 22 Q 28 50 36 64 Q 40 58 44 50', 'M 64 20 Q 68 54 48 84']],
  ['hira-ru', 'る', 'ru', 'るす', 'Tidak di rumah', ['M 30 24 L 62 22 L 24 56 Q 52 44 68 58 Q 74 76 54 82 Q 38 84 38 72 Q 42 64 54 72']],
  ['hira-re', 'れ', 're', 'れきし', 'Sejarah', ['M 34 18 L 34 84', 'M 18 38 L 46 33 L 18 68 Q 44 46 60 39 Q 72 36 70 62 Q 68 82 82 78']],
  ['hira-ro', 'ろ', 'ro', 'ろうそく', 'Lilin', ['M 30 24 L 62 22 L 24 56 Q 54 44 70 60 Q 74 78 44 84']],
  ['hira-wa', 'わ', 'wa', 'わたし', 'Saya', ['M 34 18 L 34 84', 'M 18 38 L 46 33 L 18 68 Q 44 46 60 40 Q 76 38 76 62 Q 74 78 52 84']],
  ['hira-wo', 'を', 'wo', 'ほんをよむ', 'Membaca buku (partikel)', ['M 24 28 Q 48 26 68 24', 'M 46 16 Q 40 38 28 54 Q 44 42 52 52 Q 55 60 54 70', 'M 74 44 Q 42 52 32 68 Q 32 84 74 80']],
  ['hira-n', 'ん', 'n', 'ほん', 'Buku', ['M 44 20 Q 32 54 22 82 Q 38 56 54 54 Q 58 58 54 74 Q 56 84 70 80 Q 78 74 82 62']],
];

const KATAKANA_SEION_TUPLES: RawKanaTuple[] = [
  ['kata-a', 'ア', 'a', 'アイス', 'Es krim', ['M 22 26 L 78 26 Q 66 44 54 52', 'M 49 38 Q 49 64 32 82']],
  ['kata-i', 'イ', 'i', 'イヌ', 'Anjing', ['M 66 20 Q 46 44 22 58', 'M 52 44 L 52 84']],
  ['kata-u', 'ウ', 'u', 'ウサギ', 'Kelinci', ['M 50 16 L 50 30', 'M 26 32 L 26 52', 'M 26 32 L 74 32 Q 68 66 40 84']],
  ['kata-e', 'エ', 'e', 'エレベーター', 'Lift', ['M 24 28 L 76 28', 'M 50 28 L 50 74', 'M 18 74 L 82 74']],
  ['kata-o', 'オ', 'o', 'オレンジ', 'Jeruk', ['M 22 36 L 80 36', 'M 56 18 L 56 82 L 44 74', 'M 56 38 Q 40 60 22 72']],
  ['kata-ka', 'カ', 'ka', 'カメラ', 'Kamera', ['M 24 36 L 74 36 Q 72 68 62 80 L 52 72', 'M 48 18 Q 44 56 26 80']],
  ['kata-ki', 'キ', 'ki', 'キーボード', 'Keyboard', ['M 24 36 L 74 30', 'M 18 58 L 82 50', 'M 46 18 L 56 84']],
  ['kata-ku', 'ク', 'ku', 'クラス', 'Kelas', ['M 44 20 Q 34 40 22 54', 'M 40 30 L 72 30 Q 62 66 32 84']],
  ['kata-ke', 'ケ', 'ke', 'ケーキ', 'Kue', ['M 36 20 Q 28 42 18 56', 'M 32 38 L 80 38', 'M 58 38 Q 56 66 36 84']],
  ['kata-ko', 'コ', 'ko', 'コーヒー', 'Kopi', ['M 26 30 L 74 30 L 74 74', 'M 24 74 L 74 74']],
  ['kata-sa', 'サ', 'sa', 'サラダ', 'Salad', ['M 18 40 L 82 40', 'M 36 22 L 36 60', 'M 64 20 L 64 48 Q 62 72 40 84']],
  ['kata-shi', 'シ', 'shi', 'シャツ', 'Kemeja', ['M 28 24 L 40 32', 'M 22 44 L 34 52', 'M 30 80 Q 60 68 80 34']],
  ['kata-su', 'ス', 'su', 'スーパー', 'Supermarket', ['M 26 28 L 72 28 Q 52 60 22 80', 'M 52 54 L 78 80']],
  ['kata-se', 'セ', 'se', 'セーター', 'Sweter', ['M 18 42 L 78 32 Q 68 48 56 58', 'M 38 20 L 38 72 Q 38 80 78 78']],
  ['kata-so', 'ソ', 'so', 'ソファー', 'Sofa', ['M 28 24 L 38 44', 'M 74 24 Q 62 60 32 82']],
  ['kata-ta', 'タ', 'ta', 'タクシー', 'Taksi', ['M 44 20 Q 34 40 22 54', 'M 40 30 L 72 30 Q 62 66 32 84', 'M 38 44 L 56 56']],
  ['kata-chi', 'チ', 'chi', 'チーズ', 'Keju', ['M 68 20 Q 48 28 26 32', 'M 20 50 L 82 50', 'M 52 28 L 52 56 Q 50 74 34 84']],
  ['kata-tsu', 'ツ', 'tsu', 'ツアー', 'Tur', ['M 24 24 L 32 42', 'M 46 20 L 52 38', 'M 78 24 Q 66 64 34 82']],
  ['kata-te', 'テ', 'te', 'テレビ', 'Televisi', ['M 28 26 L 72 26', 'M 18 48 L 82 48', 'M 52 48 Q 50 70 34 84']],
  ['kata-to', 'ト', 'to', 'トマト', 'Tomat', ['M 40 18 L 40 84', 'M 40 44 L 72 60']],
  ['kata-na', 'ナ', 'na', 'ナイフ', 'Pisau', ['M 18 40 L 82 40', 'M 52 18 Q 52 62 32 82']],
  ['kata-ni', 'ニ', 'ni', 'ニュース', 'Berita', ['M 28 34 L 72 34', 'M 20 72 L 80 72']],
  ['kata-nu', 'ヌ', 'nu', 'ヌードル', 'Mi', ['M 26 28 L 72 28 Q 54 62 24 82', 'M 36 46 L 74 78']],
  ['kata-ne', 'ネ', 'ne', 'ネクタイ', 'Dasi', ['M 48 16 L 54 28', 'M 24 36 L 72 36 Q 50 56 20 70', 'M 50 50 L 50 84', 'M 50 56 L 78 74']],
  ['kata-no', 'ノ', 'no', 'ノート', 'Buku catatan', ['M 68 22 Q 56 60 26 82']],
  ['kata-ha', 'ハ', 'ha', 'ハンカチ', 'Saputangan', ['M 36 28 Q 30 56 18 76', 'M 62 28 Q 70 56 84 76']],
  ['kata-hi', 'ヒ', 'hi', 'ヒーロー', 'Pahlawan', ['M 32 46 L 72 36', 'M 32 22 L 32 70 Q 32 80 76 78']],
  ['kata-fu', 'フ', 'fu', 'フルーツ', 'Buah', ['M 24 30 L 76 30 Q 64 66 30 82']],
  ['kata-he', 'ヘ', 'he', 'ヘルメット', 'Helm', ['M 16 58 Q 32 34 40 36 Q 58 54 84 72']],
  ['kata-ho', 'ホ', 'ho', 'ホテル', 'Hotel', ['M 20 36 L 80 36', 'M 50 18 L 50 82 L 40 74', 'M 32 50 L 20 72', 'M 68 50 L 80 72']],
  ['kata-ma', 'マ', 'ma', 'マップ', 'Peta', ['M 22 30 L 78 30 L 54 58', 'M 40 50 L 64 74']],
  ['kata-mi', 'ミ', 'mi', 'ミルク', 'Susu', ['M 32 26 L 68 34', 'M 30 48 L 68 56', 'M 26 70 L 74 80']],
  ['kata-mu', 'ム', 'mu', 'ムード', 'Suasana', ['M 48 22 L 24 72 L 72 68', 'M 62 52 L 80 78']],
  ['kata-me', 'メ', 'me', 'メモ', 'Catatan', ['M 68 20 Q 52 58 24 80', 'M 36 40 L 68 68']],
  ['kata-mo', 'モ', 'mo', 'モノレール', 'Monorel', ['M 26 28 L 72 28', 'M 20 50 L 78 50', 'M 44 28 L 44 72 Q 44 80 76 78']],
  ['kata-ya', 'ヤ', 'ya', 'ヤシ', 'Pohon kelapa', ['M 20 44 L 78 34 L 58 58', 'M 40 20 L 54 84']],
  ['kata-yu', 'ユ', 'yu', 'ユニフォーム', 'Seragam', ['M 28 30 L 68 30 L 64 74', 'M 18 74 L 82 74']],
  ['kata-yo', 'ヨ', 'yo', 'ヨーグルト', 'Yogurt', ['M 26 28 L 72 28 L 72 74', 'M 26 50 L 72 50', 'M 24 74 L 72 74']],
  ['kata-ra', 'ラ', 'ra', 'ラジオ', 'Radio', ['M 30 24 L 70 24', 'M 24 44 L 76 44 Q 66 72 34 84']],
  ['kata-ri', 'リ', 'ri', 'リボン', 'Pita', ['M 34 22 L 34 56', 'M 66 20 L 66 50 Q 64 72 42 84']],
  ['kata-ru', 'ル', 'ru', 'ルール', 'Aturan', ['M 34 24 Q 32 60 18 80', 'M 56 20 L 56 78 Q 74 68 84 52']],
  ['kata-re', 'レ', 're', 'レストラン', 'Restoran', ['M 34 20 L 34 78 Q 60 68 80 48']],
  ['kata-ro', 'ロ', 'ro', 'ロボット', 'Robot', ['M 26 28 L 26 76', 'M 26 28 L 74 28 L 74 76', 'M 26 72 L 74 72']],
  ['kata-wa', 'ワ', 'wa', 'ワイン', 'Anggur', ['M 26 28 L 26 52', 'M 26 28 L 74 28 Q 66 66 36 82']],
  ['kata-wo', 'ヲ', 'wo', 'ヲタク', 'Otaku (klasik)', ['M 26 28 L 72 28', 'M 26 48 L 66 48', 'M 72 28 Q 62 66 30 82']],
  ['kata-n', 'ン', 'n', 'パン', 'Roti', ['M 28 28 L 42 40', 'M 26 78 Q 58 66 80 32']],
];

const HIRAGANA_DAKUON_TUPLES: RawDerivedTuple[] = [
  ['hira-ga', 'が', 'か', 'ga', 'がっこう', 'Sekolah'],
  ['hira-gi', 'ぎ', 'き', 'gi', 'ぎんこう', 'Bank'],
  ['hira-gu', 'ぐ', 'く', 'gu', 'ぐあい', 'Kondisi'],
  ['hira-ge', 'げ', 'け', 'ge', 'げんき', 'Sehat / Semangat'],
  ['hira-go', 'ご', 'こ', 'go', 'ごはん', 'Nasi'],
  ['hira-za', 'ざ', 'さ', 'za', 'ざっし', 'Majalah'],
  ['hira-ji', 'じ', 'し', 'ji', 'じかん', 'Waktu'],
  ['hira-zu', 'ず', 'す', 'zu', 'みず', 'Air'],
  ['hira-ze', 'ぜ', 'せ', 'ze', 'ぜんぶ', 'Semuanya'],
  ['hira-zo', 'ぞ', 'そ', 'zo', 'かぞく', 'Keluarga'],
  ['hira-da', 'だ', 'た', 'da', 'だいがく', 'Universitas'],
  ['hira-di', 'ぢ', 'ち', 'ji (di)', 'はなぢ', 'Mimisan'],
  ['hira-du', 'づ', 'つ', 'zu (du)', 'つづく', 'Berlanjut'],
  ['hira-de', 'で', 'て', 'de', 'でんしゃ', 'Kereta listrik'],
  ['hira-do', 'ど', 'と', 'do', 'まど', 'Jendela'],
  ['hira-ba', 'ば', 'は', 'ba', 'ばしょ', 'Tempat'],
  ['hira-bi', 'び', 'ひ', 'bi', 'びょういん', 'Rumah sakit'],
  ['hira-bu', 'ぶ', 'ふ', 'bu', 'ぶんか', 'Budaya'],
  ['hira-be', 'べ', 'へ', 'be', 'べんきょう', 'Belajar'],
  ['hira-bo', 'ぼ', 'ほ', 'bo', 'ぼうし', 'Topi'],
];

const KATAKANA_DAKUON_TUPLES: RawDerivedTuple[] = [
  ['kata-ga', 'ガ', 'カ', 'ga', 'ガラス', 'Kaca'],
  ['kata-gi', 'ギ', 'キ', 'gi', 'ギター', 'Gitar'],
  ['kata-gu', 'グ', 'ク', 'gu', 'グラス', 'Gelas'],
  ['kata-ge', 'ゲ', 'ケ', 'ge', 'ゲーム', 'Permainan / Game'],
  ['kata-go', 'ゴ', 'コ', 'go', 'ゴミ', 'Sampah'],
  ['kata-za', 'ザ', 'サ', 'za', 'ピザ', 'Pizza'],
  ['kata-ji', 'ジ', 'シ', 'ji', 'ジュース', 'Jus'],
  ['kata-zu', 'ズ', 'ス', 'zu', 'チーズ', 'Keju'],
  ['kata-ze', 'ゼ', 'セ', 'ze', 'ゼロ', 'Nol'],
  ['kata-zo', 'ゾ', 'ソ', 'zo', 'リゾート', 'Resor'],
  ['kata-da', 'ダ', 'タ', 'da', 'ダンス', 'Tarian'],
  ['kata-di', 'ヂ', 'チ', 'ji (di)', 'ヂャンボ', 'Bunyi di/ji khusus'],
  ['kata-du', 'ヅ', 'ツ', 'zu (du)', '缶ヅメ', 'Makanan kaleng'],
  ['kata-de', 'デ', 'テ', 'de', 'デザイン', 'Desain'],
  ['kata-do', 'ド', 'ト', 'do', 'ドア', 'Pintu'],
  ['kata-ba', 'バ', 'ハ', 'ba', 'バス', 'Bus'],
  ['kata-bi', 'ビ', 'ヒ', 'bi', 'ビル', 'Gedung'],
  ['kata-bu', 'ブ', 'フ', 'bu', 'テーブル', 'Meja'],
  ['kata-be', 'ベ', 'ヘ', 'be', 'ベッド', 'Tempat tidur'],
  ['kata-bo', 'ボ', 'ホ', 'bo', 'ボール', 'Bola'],
];

const HIRAGANA_HANDAKUON_TUPLES: RawDerivedTuple[] = [
  ['hira-pa', 'ぱ', 'は', 'pa', 'パン', 'Roti'],
  ['hira-pi', 'ぴ', 'ひ', 'pi', 'えんぴつ', 'Pensil'],
  ['hira-pu', 'ぷ', 'ふ', 'pu', 'きっぷ', 'Tiket'],
  ['hira-pe', 'ぺ', 'へ', 'pe', 'いっぺん', 'Sekali'],
  ['hira-po', 'ぽ', 'ほ', 'po', 'たんぽぽ', 'Bunga dandelion'],
];

const KATAKANA_HANDAKUON_TUPLES: RawDerivedTuple[] = [
  ['kata-pa', 'パ', 'ハ', 'pa', 'パソコン', 'Komputer / PC'],
  ['kata-pi', 'ピ', 'ヒ', 'pi', 'ピアノ', 'Piano'],
  ['kata-pu', 'プ', 'フ', 'pu', 'プール', 'Kolam renang'],
  ['kata-pe', 'ペ', 'ヘ', 'pe', 'ペン', 'Pena'],
  ['kata-po', 'ポ', 'ホ', 'po', 'ポケット', 'Saku'],
];

const HIRAGANA_YOUON_TUPLES: RawYouonTuple[] = [
  ['hira-kya', 'きゃ', 'き', 'や', 'kya', 'きゃく', 'Tamu'],
  ['hira-kyu', 'きゅ', 'き', 'ゆ', 'kyu', 'きゅうり', 'Timun'],
  ['hira-kyo', 'きょ', 'き', 'よ', 'kyo', 'きょうしつ', 'Ruang kelas'],
  ['hira-gya', 'ぎゃ', 'ぎ', 'や', 'gya', 'ぎゃく', 'Kebalikan'],
  ['hira-gyu', 'ぎゅ', 'ぎ', 'ゆ', 'gyu', 'ぎゅうにゅう', 'Susu sapi'],
  ['hira-gyo', 'ぎょ', 'ぎ', 'よ', 'gyo', 'きんぎょ', 'Ikan mas'],
  ['hira-sha', 'しゃ', 'し', 'や', 'sha', 'しゃしん', 'Foto'],
  ['hira-shu', 'しゅ', 'し', 'ゆ', 'shu', 'しゅくだい', 'Pekerjaan rumah'],
  ['hira-sho', 'しょ', 'し', 'よ', 'sho', 'しょうがっこう', 'SD'],
  ['hira-ja', 'じゃ', 'じ', 'や', 'ja', 'じゃあね', 'Sampai jumpa'],
  ['hira-ju', 'じゅ', 'じ', 'ゆ', 'ju', 'じゅぎょう', 'Pelajaran'],
  ['hira-jo', 'じょ', 'じ', 'よ', 'jo', 'じょうず', 'Mahir'],
  ['hira-cha', 'ちゃ', 'ち', 'や', 'cha', 'おちゃ', 'Teh'],
  ['hira-chu', 'ちゅ', 'ち', 'ゆ', 'chu', 'ちゅうい', 'Perhatian'],
  ['hira-cho', 'ちょ', 'ち', 'よ', 'cho', 'ちょっと', 'Sebentar'],
  ['hira-nya', 'にゃ', 'に', 'や', 'nya', 'にゃんこ', 'Kucing lucu'],
  ['hira-nyu', 'にゅ', 'に', 'ゆ', 'nyu', 'にゅうがく', 'Masuk sekolah'],
  ['hira-nyo', 'にょ', 'に', 'よ', 'nyo', 'にょうぼう', 'Istri'],
  ['hira-hya', 'ひゃ', 'ひ', 'や', 'hya', 'ひゃく', 'Seratus'],
  ['hira-hyu', 'ひゅ', 'ひ', 'ゆ', 'hyu', 'ひゅうが', 'Cahaya matahari'],
  ['hira-hyo', 'ひょ', 'ひ', 'よ', 'hyo', 'ひょうげん', 'Ekspresi'],
  ['hira-bya', 'びゃ', 'び', 'や', 'bya', 'さんびゃく', 'Tiga ratus'],
  ['hira-byu', 'びゅ', 'び', 'ゆ', 'byu', 'ごびゅう', 'Kekeliruan'],
  ['hira-byo', 'びょ', 'び', 'よ', 'byo', 'びょういん', 'Rumah sakit'],
  ['hira-pya', 'ぴゃ', 'ぴ', 'や', 'pya', 'ろっぴゃく', 'Enam ratus'],
  ['hira-pyu', 'ぴゅ', 'ぴ', 'ゆ', 'pyu', 'ぴゅうっと', 'Desingan angin'],
  ['hira-pyo', 'ぴょ', 'ぴ', 'よ', 'pyo', 'はっぴょう', 'Presentasi'],
  ['hira-mya', 'みゃ', 'み', 'や', 'mya', 'みゃく', 'Denyut nadi'],
  ['hira-myu', 'みゅ', 'み', 'ゆ', 'myu', 'みゅう', 'Bunyi myu'],
  ['hira-myo', 'みょ', 'み', 'よ', 'myo', 'みょうじ', 'Nama keluarga'],
  ['hira-rya', 'りゃ', 'り', 'や', 'rya', 'りゃくご', 'Singkatan'],
  ['hira-ryu', 'りゅ', 'り', 'ゆ', 'ryu', 'りゅうがく', 'Studi luar negeri'],
  ['hira-ryo', 'りょ', 'り', 'よ', 'ryo', 'りょこう', 'Wisata / Traveling'],
];

const KATAKANA_YOUON_TUPLES: RawYouonTuple[] = [
  ['kata-kya', 'キャ', 'キ', 'ヤ', 'kya', 'キャンプ', 'Berkemah'],
  ['kata-kyu', 'キュ', 'キ', 'ユ', 'kyu', 'バーベキュー', 'Barbeku'],
  ['kata-kyo', 'キョ', 'キ', 'ヨ', 'kyo', 'キョリ', 'Jarak'],
  ['kata-gya', 'ギャ', 'ギ', 'ヤ', 'gya', 'ギャップ', 'Perbedaan / Gap'],
  ['kata-gyu', 'ギュ', 'ギ', 'ユ', 'gyu', 'フィギュア', 'Figur'],
  ['kata-gyo', 'ギョ', 'ギ', 'ヨ', 'gyo', 'ギョーザ', 'Gyoza'],
  ['kata-sha', 'シャ', 'シ', 'ヤ', 'sha', 'シャツ', 'Kemeja'],
  ['kata-shu', 'シュ', 'シ', 'ユ', 'shu', 'シューズ', 'Sepatu'],
  ['kata-sho', 'ショ', 'シ', 'ヨ', 'sho', 'ショッピング', 'Belanja'],
  ['kata-ja', 'ジャ', 'ジ', 'ヤ', 'ja', 'ジャケット', 'Jaket'],
  ['kata-ju', 'ジュ', 'ジ', 'ユ', 'ju', 'ジュース', 'Jus'],
  ['kata-jo', 'ジョ', 'ジ', 'ヨ', 'jo', 'ジョギング', 'Joging'],
  ['kata-cha', 'チャ', 'チ', 'ヤ', 'cha', 'チャンス', 'Kesempatan'],
  ['kata-chu', 'チュ', 'チ', 'ユ', 'chu', 'シチュー', 'Sup krim'],
  ['kata-cho', 'チョ', 'チ', 'ヨ', 'cho', 'チョコレート', 'Cokelat'],
  ['kata-nya', 'ニャ', 'ニ', 'ヤ', 'nya', 'ニャー', 'Meong'],
  ['kata-nyu', 'ニュ', 'ニ', 'ユ', 'nyu', 'ニュース', 'Berita'],
  ['kata-nyo', 'ニョ', 'ニ', 'ヨ', 'nyo', 'ニョッキ', 'Gnocchi'],
  ['kata-hya', 'ヒャ', 'ヒ', 'ヤ', 'hya', 'ヒャクエン', 'Seratus yen'],
  ['kata-hyu', 'ヒュ', 'ヒ', 'ユ', 'hyu', 'ヒューズ', 'Sekring'],
  ['kata-hyo', 'ヒョ', 'ヒ', 'ヨ', 'hyo', 'ヒョウ', 'Macan tutul'],
  ['kata-bya', 'ビャ', 'ビ', 'ヤ', 'bya', 'ビャクヤ', 'Malam putih'],
  ['kata-byu', 'ビュ', 'ビ', 'ユ', 'byu', 'インタビュー', 'Wawancara'],
  ['kata-byo', 'ビョ', 'ビ', 'ヨ', 'byo', 'ビョウ', 'Detik'],
  ['kata-pya', 'ピャ', 'ピ', 'ヤ', 'pya', 'ピャオ', 'Bunyi pya'],
  ['kata-pyu', 'ピュ', 'ピ', 'ユ', 'pyu', 'コンピュータ', 'Komputer'],
  ['kata-pyo', 'ピョ', 'ピ', 'ヨ', 'pyo', 'ピョン', 'Melompat'],
  ['kata-mya', 'ミャ', 'ミ', 'ヤ', 'mya', 'ミャンマー', 'Myanmar'],
  ['kata-myu', 'ミュ', 'ミ', 'ユ', 'myu', 'ミュージック', 'Musik'],
  ['kata-myo', 'ミョ', 'ミ', 'ヨ', 'myo', 'ミョウジ', 'Nama keluarga'],
  ['kata-rya', 'リャ', 'リ', 'ヤ', 'rya', 'リャマ', 'Llama'],
  ['kata-ryu', 'リュ', 'リ', 'ユ', 'ryu', 'リュック', 'Tas ransel'],
  ['kata-ryo', 'リョ', 'リ', 'ヨ', 'ryo', 'リョコウ', 'Wisata'],
];

const seionEntries: KanaEntry[] = [
  ...HIRAGANA_SEION_TUPLES.map(([id, char, romaji, exampleWord, exampleMeaning, strokes]) => ({
    id,
    kanji: char,
    reading: romaji,
    romaji,
    meaning: `Hiragana "${romaji}"`,
    level: 'HIRAGANA' as const,
    soundGroup: 'seion' as const,
    exampleWord,
    exampleReading: romaji,
    exampleMeaning,
    strokes,
  })),
  ...KATAKANA_SEION_TUPLES.map(([id, char, romaji, exampleWord, exampleMeaning, strokes]) => ({
    id,
    kanji: char,
    reading: romaji,
    romaji,
    meaning: `Katakana "${romaji}"`,
    level: 'KATAKANA' as const,
    soundGroup: 'seion' as const,
    exampleWord,
    exampleReading: romaji,
    exampleMeaning,
    strokes,
  })),
];

const seionStrokesMap = new Map<string, string[]>(
  seionEntries.map((entry) => [entry.kanji, entry.strokes])
);

function scaleDerivedBase(strokes: string[]): string[] {
  return strokes.map((d) => transformSvgPath(d, 0.85, 2, 0.9, 6));
}

const dakuonEntries: KanaEntry[] = [
  ...HIRAGANA_DAKUON_TUPLES.map(([id, char, baseChar, romaji, exampleWord, exampleMeaning]) => ({
    id,
    kanji: char,
    reading: romaji,
    romaji,
    meaning: `Hiragana Dakuon "${romaji}"`,
    level: 'HIRAGANA' as const,
    soundGroup: 'dakuon' as const,
    exampleWord,
    exampleReading: romaji,
    exampleMeaning,
    composition: `${baseChar} + ゛ → ${char}`,
    strokes: [...scaleDerivedBase(seionStrokesMap.get(baseChar) ?? []), ...DAKUTEN_STROKES],
  })),
  ...KATAKANA_DAKUON_TUPLES.map(([id, char, baseChar, romaji, exampleWord, exampleMeaning]) => ({
    id,
    kanji: char,
    reading: romaji,
    romaji,
    meaning: `Katakana Dakuon "${romaji}"`,
    level: 'KATAKANA' as const,
    soundGroup: 'dakuon' as const,
    exampleWord,
    exampleReading: romaji,
    exampleMeaning,
    composition: `${baseChar} + ゛ → ${char}`,
    strokes: [...scaleDerivedBase(seionStrokesMap.get(baseChar) ?? []), ...DAKUTEN_STROKES],
  })),
];

const handakuonEntries: KanaEntry[] = [
  ...HIRAGANA_HANDAKUON_TUPLES.map(([id, char, baseChar, romaji, exampleWord, exampleMeaning]) => ({
    id,
    kanji: char,
    reading: romaji,
    romaji,
    meaning: `Hiragana Handakuon "${romaji}"`,
    level: 'HIRAGANA' as const,
    soundGroup: 'handakuon' as const,
    exampleWord,
    exampleReading: romaji,
    exampleMeaning,
    composition: `${baseChar} + ゜ → ${char}`,
    strokes: [...scaleDerivedBase(seionStrokesMap.get(baseChar) ?? []), ...HANDAKUTEN_STROKES],
  })),
  ...KATAKANA_HANDAKUON_TUPLES.map(([id, char, baseChar, romaji, exampleWord, exampleMeaning]) => ({
    id,
    kanji: char,
    reading: romaji,
    romaji,
    meaning: `Katakana Handakuon "${romaji}"`,
    level: 'KATAKANA' as const,
    soundGroup: 'handakuon' as const,
    exampleWord,
    exampleReading: romaji,
    exampleMeaning,
    composition: `${baseChar} + ゜ → ${char}`,
    strokes: [...scaleDerivedBase(seionStrokesMap.get(baseChar) ?? []), ...HANDAKUTEN_STROKES],
  })),
];

const singleCharStrokesMap = new Map<string, string[]>([
  ...seionEntries.map((e) => [e.kanji, e.strokes] as const),
  ...dakuonEntries.map((e) => [e.kanji, e.strokes] as const),
  ...handakuonEntries.map((e) => [e.kanji, e.strokes] as const),
]);

function composeYouonStrokes(leftChar: string, rightBaseChar: string): string[] {
  const leftStrokes = (singleCharStrokesMap.get(leftChar) ?? []).map((d) =>
    transformSvgPath(d, 0.52, 2, 0.82, 10)
  );
  const rightStrokes = (singleCharStrokesMap.get(rightBaseChar) ?? []).map((d) =>
    transformSvgPath(d, 0.45, 51, 0.56, 36)
  );
  return [...leftStrokes, ...rightStrokes];
}

const SMALL_YOUON_CHAR: Record<string, string> = {
  や: 'ゃ',
  ゆ: 'ゅ',
  よ: 'ょ',
  ヤ: 'ャ',
  ユ: 'ュ',
  ヨ: 'ョ',
};

const youonEntries: KanaEntry[] = [
  ...HIRAGANA_YOUON_TUPLES.map(
    ([id, char, leftChar, rightBaseChar, romaji, exampleWord, exampleMeaning]) => ({
      id,
      kanji: char,
      reading: romaji,
      romaji,
      meaning: `Hiragana Yōon "${romaji}"`,
      level: 'HIRAGANA' as const,
      soundGroup: 'youon' as const,
      exampleWord,
      exampleReading: romaji,
      exampleMeaning,
      composition: `${leftChar} + ${SMALL_YOUON_CHAR[rightBaseChar] ?? rightBaseChar} → ${char}`,
      strokes: composeYouonStrokes(leftChar, rightBaseChar),
    })
  ),
  ...KATAKANA_YOUON_TUPLES.map(
    ([id, char, leftChar, rightBaseChar, romaji, exampleWord, exampleMeaning]) => ({
      id,
      kanji: char,
      reading: romaji,
      romaji,
      meaning: `Katakana Yōon "${romaji}"`,
      level: 'KATAKANA' as const,
      soundGroup: 'youon' as const,
      exampleWord,
      exampleReading: romaji,
      exampleMeaning,
      composition: `${leftChar} + ${SMALL_YOUON_CHAR[rightBaseChar] ?? rightBaseChar} → ${char}`,
      strokes: composeYouonStrokes(leftChar, rightBaseChar),
    })
  ),
];

export const KANA_DATA: KanaEntry[] = [
  ...seionEntries,
  ...dakuonEntries,
  ...handakuonEntries,
  ...youonEntries,
];

export const KANA_STROKES_BY_CHAR: Record<string, string[]> = Object.fromEntries(
  KANA_DATA.map((entry) => [entry.kanji, entry.strokes])
);

export function getKanaStrokes(charOrId: string): string[] | null {
  if (KANA_STROKES_BY_CHAR[charOrId]) return KANA_STROKES_BY_CHAR[charOrId];
  const found = KANA_DATA.find((item) => item.id === charOrId || item.kanji === charOrId);
  return found ? found.strokes : null;
}

export function getKanaSoundGroup(charOrId: string): KanaSoundGroup | null {
  const found = KANA_DATA.find((item) => item.id === charOrId || item.kanji === charOrId);
  return found ? found.soundGroup : null;
}
