type ActiveFreq = 'monthly' | 'quarterly' | 'biannual' | 'yearly'

export const COLORS: readonly string[] = [
  '#FFD93D', '#6BCB77', '#4D96FF', '#FF6B6B', '#C77DFF', '#FF9F1C',
  '#2EC4B6', '#E71D36', '#FF6B35', '#F72585', '#4CC9F0', '#ADB5BD',
  '#B5E48C', '#90E0EF', '#FFC8DD', '#FFAFCC',
]

export type EmojiGroupKey = 'money' | 'food' | 'transport' | 'home' | 'shopping' | 'health' | 'entertainment' | 'other'

export const EMOJI_GROUPS: readonly { key: EmojiGroupKey; emojis: readonly string[] }[] = [
  { key: 'money',         emojis: ['💰','💳','🏦','💵','💸','🏧','💹','📈','🧾','🪙','💎','🤑'] },
  { key: 'food',          emojis: ['🍕','🍔','🍽️','☕','🥤','🍜','🥐','🍣','🍱','🧃','🍺','🧋','🥗','🍰','🛒'] },
  { key: 'transport',     emojis: ['🚗','🚌','✈️','🚂','🛵','🚲','🛣️','⛽','🅿️','🚕','🏍️','🛳️','🚁','🚦'] },
  { key: 'home',          emojis: ['🏠','💡','🔌','🛁','🧹','🌿','🏗️','🪴','🧺','🛋️','🪟','🔑','🏡','🧰'] },
  { key: 'shopping',      emojis: ['🛍️','👗','💄','👠','💅','💍','🕶️','🎒','👟','🧴','🪥','🧸','🎀','👔'] },
  { key: 'health',        emojis: ['💊','🏥','🧠','💪','🦷','🩺','🧴','🩹','🏋️','🧘','🩻','🫀','🌡️'] },
  { key: 'entertainment', emojis: ['🎬','🎮','📱','🎵','🎨','🎪','🏆','🎯','📚','💻','🎭','🎤','🎸','🎲'] },
  { key: 'other',         emojis: ['✨','🎓','🎁','🐾','🌈','⭐','🎉','🤝','🌍','📦','🔔','🗓️','📷','🏖️','🚀'] },
]

export const FREQS: readonly { value: ActiveFreq; en: string; zh: string }[] = [
  { value: 'monthly',   en: 'Monthly',   zh: '每月'   },
  { value: 'quarterly', en: 'Quarterly', zh: '每季度' },
  { value: 'biannual',  en: 'Biannual',  zh: '每半年' },
  { value: 'yearly',    en: 'Yearly',    zh: '每年'   },
]
