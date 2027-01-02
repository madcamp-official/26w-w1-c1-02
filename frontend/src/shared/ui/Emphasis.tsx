export function Emphasis({ text }: { text: string }) {
  return text
    .split(/\*\*([^*]+)\*\*/g)
    .map((part, i) => (i % 2 ? <strong key={i}>{part}</strong> : part))
}
