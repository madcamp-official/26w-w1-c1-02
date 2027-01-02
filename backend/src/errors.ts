// 사용자에게 이유를 알려줄 수 있는 에러. app.ts에서 { message } 모양으로 바꿔 보낸다.
export class ApiError extends Error {
  status: number

  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}
