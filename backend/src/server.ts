import { app } from './app.ts'

const port = Number(process.env.PORT ?? 3000)
const host = process.env.HOST ?? '127.0.0.1'

app.listen(port, host, (error) => {
  if (error) throw error
  console.log(`API listening on http://${host}:${port}`)
})
