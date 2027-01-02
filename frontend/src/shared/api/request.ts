export class ApiError extends Error {
  readonly status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}
type Options = { token?: string; signal?: AbortSignal; method?: 'GET' | 'POST'; body?: unknown }

export async function request<T>(
  path: string,
  { token, signal, method = 'GET', body }: Options = {},
): Promise<T> {
  const headers = new Headers({ Accept: 'application/json' })
  if (token) headers.set('Authorization', 'Bearer ' + token)
  if (body !== undefined) headers.set('Content-Type', 'application/json')
  const response = await fetch('/api/' + path, {
    method,
    signal,
    headers,
    body: JSON.stringify(body),
  })
  const raw = await response.text()
  let data
  try {
    data = raw ? JSON.parse(raw) : undefined
  } catch {
    throw new ApiError(response.status, '서버 응답을 읽을 수 없어요.')
  }
  if (!response.ok) throw new ApiError(response.status, data?.message ?? '요청을 처리할 수 없어요.')
  return data
}
