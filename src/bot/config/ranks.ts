export interface Rank {
  name: string;
  arabicName: string;
  minPoints: number;
  roleColor: string;
  emoji: string;
  description: string;
}

export const ARK_RANKS: Rank[] = [
  { name: "Survivor",        arabicName: "ناجٍ",              minPoints: 0,      roleColor: "#808080", emoji: "🪨",  description: "ناجٍ جديد — بداية رحلتك في ARK" },
  { name: "Stone Age",       arabicName: "عصر الحجر",         minPoints: 75,     roleColor: "#A0A0A0", emoji: "🗿",  description: "بدأت تتعلم فنون البقاء" },
  { name: "Scout",           arabicName: "كشّاف",             minPoints: 200,    roleColor: "#78C850", emoji: "🔭",  description: "كشّاف يجوب أراضي ARK" },
  { name: "Tamed Fighter",   arabicName: "مقاتل أليف",        minPoints: 400,    roleColor: "#4CAF50", emoji: "🦖",  description: "مقاتل يمتلك أول مخلوق أليف" },
  { name: "Hunter",          arabicName: "صياد",              minPoints: 700,    roleColor: "#8BC34A", emoji: "🏹",  description: "صياد ماهر في الأراضي البرية" },
  { name: "Tribe Member",    arabicName: "عضو قبيلة",         minPoints: 1100,   roleColor: "#2196F3", emoji: "⚔️", description: "انضم لقبيلة وأصبح جزءاً من الفريق" },
  { name: "Dino Rider",      arabicName: "راكب ديناصور",      minPoints: 1600,   roleColor: "#9C27B0", emoji: "🐉",  description: "يمتطي الديناصورات بكل فخر" },
  { name: "Beast Tamer",     arabicName: "مروّض الوحوش",      minPoints: 2200,   roleColor: "#673AB7", emoji: "🦣",  description: "مروّض الوحوش الضخمة" },
  { name: "Alpha Hunter",    arabicName: "صياد ألفا",         minPoints: 3000,   roleColor: "#FF9800", emoji: "🔥",  description: "اصطاد ألفا وأثبت قوته" },
  { name: "Wyvern Knight",   arabicName: "فارس التنين",       minPoints: 4000,   roleColor: "#FF5722", emoji: "🐲",  description: "فارس يركب الوايفرن بسيادة" },
  { name: "Tribe Officer",   arabicName: "ضابط القبيلة",      minPoints: 5500,   roleColor: "#F44336", emoji: "🛡️", description: "ضابط يقود صفوف القبيلة" },
  { name: "Tribe Leader",    arabicName: "زعيم القبيلة",      minPoints: 7500,   roleColor: "#E91E63", emoji: "👑",  description: "زعيم لا يُقهر" },
  { name: "ARK Champion",    arabicName: "بطل ARK",           minPoints: 10000,  roleColor: "#FF4500", emoji: "🏆",  description: "بطل أثبت وجوده في عالم ARK" },
  { name: "ARK Legend",      arabicName: "أسطورة ARK",        minPoints: 15000,  roleColor: "#FFD700", emoji: "⚡",  description: "أسطورة يُحكى عنها في كل القبائل" },
  { name: "Overseer",        arabicName: "المراقب الأعلى",   minPoints: 22000,  roleColor: "#00E5FF", emoji: "🌀",  description: "وصل لقلعة الأوفرسير وهزمها" },
  { name: "Ascended",        arabicName: "المصعود",           minPoints: 35000,  roleColor: "#E040FB", emoji: "✨",  description: "المصعود — الرتبة الأسطورية القصوى" },
];

export function getRankForPoints(points: number): Rank {
  let rank = ARK_RANKS[0]!;
  for (const r of ARK_RANKS) {
    if (points >= r.minPoints) rank = r;
    else break;
  }
  return rank;
}

export function getNextRank(points: number): Rank | null {
  for (const r of ARK_RANKS) {
    if (points < r.minPoints) return r;
  }
  return null;
}
