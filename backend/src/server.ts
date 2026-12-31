import { createServer } from 'node:http'
import { route } from './app.ts'

const port = Number(process.env.PORT ?? 3000)
const host = process.env.HOST ?? '127.0.0.1'

const server = createServer((req, res) => {
  const { status, body } = route(req.method, req.url)
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' })
  res.end(JSON.stringify(body))
})

server.listen(port, host, () => {
  console.log(`API listening on http://${host}:${port}`)
})
