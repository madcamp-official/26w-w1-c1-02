export function route(method: string | undefined, url: string | undefined) {
  if (method === 'GET' && url?.split('?')[0] === '/api/health') {
    return { status: 200, body: { status: 'ok' } }
  }

  return { status: 404, body: { error: 'Not found' } }
}
