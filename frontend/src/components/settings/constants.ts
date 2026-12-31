export const PRESET_AVATARS = [
  { id: "apsara", name: "Angkor", url: "/images/cards/card-angkor.webp" },
  { id: "bayon", name: "Bayon", url: "/images/cards/card-history.webp" },
  { id: "script", name: "Palm", url: "/images/cards/card-language.webp" },
  { id: "lotus", name: "Lotus", url: "/images/khmer-assets/khmer-medallion-lotus-4.webp" },
  { id: "horizon", name: "Phnom", url: "/images/cards/card-economy.webp" },
  { id: "tech", name: "Digital", url: "/images/cards/card-tech.webp" },
];

export interface VoicePersona {
  id: string;
  name: string;
  initial: string;
  role: string;
  category: "educator" | "elder" | "professional" | "youth" | "monastic" | "english";
  desc: string;
  sampleText: string;
}

export const KHMER_VOICE_PERSONAS: VoicePersona[] = [
  {
    id: "prof-chan",
    name: "សាស្ត្រាចារ្យ ច័ន្ទ (Prof. Chan)",
    initial: "C",
    role: "Senior Professor",
    category: "educator",
    desc: "សំឡេងសាស្ត្រាចារ្យជាន់ខ្ពស់ ធ្ងន់ និងប្រកបដោយគតិបណ្ឌិត",
    sampleText: "សួស្តីប្អូនៗនិស្សិត ខ្ញុំបាទសាស្ត្រាចារ្យ ច័ន្ទ។",
  },
  {
    id: "teacher-sokha",
    name: "លោកគ្រូ សុភា (Teacher Sokha)",
    initial: "S",
    role: "Tech & STEM Educator",
    category: "educator",
    desc: "សំឡេងគ្រូបង្រៀនបច្ចេកវិទ្យា ស្វាហាប់ ច្បាស់ និងរស់រវើក",
    sampleText: "សួស្តីទាំងអស់គ្នា! ខ្ញុំបាទលោកគ្រូ សុភា ផ្នែកបច្ចេកវិទ្យា។",
  },
  {
    id: "teacher-bopha",
    name: "អ្នកគ្រូ បុប្ផា (Teacher Bopha)",
    initial: "B",
    role: "Literature Educator",
    category: "educator",
    desc: "សំឡេងអ្នកគ្រូអក្សរសាស្ត្រខ្មែរ ស្រទន់ ច្បាស់ និងកក់ក្តៅ",
    sampleText: "សួស្តីកូនៗសិស្សានុសិស្ស អ្នកគ្រូឈ្មោះ បុប្ផា។",
  },
  {
    id: "km-KH-PisethNeural",
    name: "លោកគ្រូ ពិសិដ្ឋ (Piseth)",
    initial: "P",
    role: "Standard Male Voice",
    category: "educator",
    desc: "សំឡេងគ្រូបង្រៀនបុរសធម្មជាតិ ស្តង់ដារទូទៅ",
    sampleText: "ជម្រាបសួរ! ខ្ញុំបាទឈ្មោះ ពិសិដ្ឋ សូមស្វាគមន៍មកកាន់ សាស្ត្រា AI។",
  },
  {
    id: "km-KH-SreymomNeural",
    name: "អ្នកគ្រូ ស្រីមុំ (Sreymom)",
    initial: "S",
    role: "Standard Female Voice",
    category: "educator",
    desc: "សំឡេងគ្រូបង្រៀននារីធម្មជាតិ ស្តង់ដារទូទៅ",
    sampleText: "ជម្រាបសួរ! នាងខ្ញុំឈ្មោះ ស្រីមុំ រីករាយណាស់ដែលបានជួយលោកអ្នក។",
  },
  {
    id: "grandpa-kong",
    name: "លោកតា គង់ (Grandpa Kong)",
    initial: "K",
    role: "Elder Historian",
    category: "elder",
    desc: "សំឡេងព្រឹទ្ធាចារ្យនិទានរឿងប្រវត្តិសាស្ត្រ និងសាស្ត្រាស្លឹករឹត",
    sampleText: "ឱចៅៗអើយ! ថ្ងៃនេះតាមានរឿងប្រវត្តិសាស្ត្រនិទានឱ្យស្តាប់។",
  },
];
