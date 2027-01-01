export async function readJson(response: Response): Promise<unknown> {
  const body: unknown = await response.json()
  return body
}
