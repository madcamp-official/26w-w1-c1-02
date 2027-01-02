const volume = {
  shutter: 0.38,
  flip: 0.52,
  select: 0.32,
  play: 0.65,
  chat: 0.32,
  cash: 0.52,
  bell: 0.54,
  stack: 0.58,
  withdraw: 0.56,
  crowd: 0.19,
}
type Cue = keyof typeof volume
type Track = Cue | 'music'
let context: AudioContext | undefined
const buffers = new Map<Track, Promise<AudioBuffer | undefined>>()
const active = new Map<Cue, AudioBufferSourceNode>()
const pending = new Map<Cue, number>()

function load(audio: AudioContext, cue: Track) {
  const cached = buffers.get(cue)
  if (cached) return cached
  const url =
    cue === 'music'
      ? '/music/Jazz-Noir.mp3'
      : '/sounds/' + cue + (cue === 'shutter' ? '.mp3' : '.wav')
  const loading = fetch(url)
    .then((response) => {
      if (!response.ok) throw new Error(response.statusText)
      return response.arrayBuffer()
    })
    .then((bytes) => audio.decodeAudioData(bytes))
    .catch(() => {
      // Allow the next playback to retry a failed preload.
      buffers.delete(cue)
      return undefined
    })
  buffers.set(cue, loading)
  return loading
}

// Browsers require user interaction before starting audio.
function unlock() {
  if (!window.AudioContext) return
  if (!context || context.state === 'closed') {
    context = new AudioContext()
    musicGain = undefined
  }
  if (!musicGain) void startMusic(context)
  if (context.state !== 'running') void context.resume().catch(() => {})
}

export function preloadGameSounds() {
  if (!context) return
  for (const cue of Object.keys(volume) as Cue[]) void load(context, cue)
}

function silence() {
  pending.clear()
  for (const source of active.values()) source.stop()
  active.clear()
}

export function listenForAudio() {
  unlock()
  window.addEventListener('pointerdown', unlock, true)
  window.addEventListener('click', unlock, true)
  window.addEventListener('keydown', unlock, true)
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) silence()
    else unlock()
    updateMusicVolume()
  })
}

// Keep a single loop for the entire site, independent of room and route changes.
let musicGain: GainNode | undefined

function updateMusicVolume() {
  if (!musicGain) return
  const now = musicGain.context.currentTime
  const gain = musicGain.gain
  gain.cancelScheduledValues(now)
  gain.setValueAtTime(gain.value, now)
  gain.linearRampToValueAtTime(document.hidden ? 0 : 0.105, now + (document.hidden ? 0.05 : 0.45))
}

async function startMusic(audio: AudioContext) {
  const buffer = await load(audio, 'music')
  if (!buffer || musicGain || audio !== context || audio.state === 'closed') return
  const source = audio.createBufferSource()
  source.buffer = buffer
  source.loop = true
  // Jazz Noir: 44 bars at 110 BPM. Join the quiet pickup before the last
  // bass hit to the opening pickup, skipping the sustained ending.
  source.loopStart = 0.365
  source.loopEnd = source.loopStart + 96
  musicGain = audio.createGain()
  musicGain.gain.value = 0
  source.connect(musicGain).connect(audio.destination)
  source.onended = () => {
    if (audio !== context || audio.state === 'closed') return
    musicGain?.disconnect()
    musicGain = undefined
    if (!document.hidden) void startMusic(audio)
  }
  updateMusicVolume()
  source.start()
}

export async function playSound(cue: Cue, rate = 1, delayMs = 0) {
  const audio = context
  if (!audio || document.hidden) return
  const requested = performance.now()
  pending.set(cue, requested)
  const buffer = await load(audio, cue)
  if (!buffer) return
  if (audio.state !== 'running') await audio.resume().catch(() => {})
  if (pending.get(cue) !== requested || document.hidden || audio.state !== 'running') return
  pending.delete(cue)
  // Avoid replaying stale cues after a long network or browser suspension.
  if (performance.now() - requested > 1000) return
  const source = audio.createBufferSource()
  const gain = audio.createGain()
  source.buffer = buffer
  source.playbackRate.value = rate
  gain.gain.value = volume[cue]
  source.connect(gain).connect(audio.destination)
  active.get(cue)?.stop()
  active.set(cue, source)
  source.onended = () => {
    if (active.get(cue) === source) active.delete(cue)
  }
  if (cue === 'shutter') {
    // Keep the recorded click aligned even if decoding finishes after the requested start.
    const delay = (delayMs - (performance.now() - requested)) / 1000
    source.start(audio.currentTime + Math.max(0, delay), Math.max(0, -delay))
  } else source.start()
}
