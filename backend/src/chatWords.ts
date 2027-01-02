export const reactions = ['떡상', '떡락', 'ㅋㅋㅋ', '나이스', '좋아', '싫어']
export const maxWords = 6
export type ChatMessage = { id: number; playerId: number; text: string }

export function composeMessage(words: unknown, companies: string[], names: string[]) {
  const allowed = new Set([...companies, ...names, ...reactions])
  if (!Array.isArray(words) || !words.length || words.length > maxWords) return null
  return words.every((word) => typeof word === 'string' && allowed.has(word))
    ? words.join(' ')
    : null
}
