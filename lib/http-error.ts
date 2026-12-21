export class FieldError extends Error {
  constructor(message: string) {
    super(message)
    this.name = "FieldError"
  }
}

export class HttpError extends Error {
  status: number

  constructor(status: number, message: string) {
    super(message)
    this.name = "HttpError"
    this.status = status
  }
}
