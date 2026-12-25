export async function api<T>(path: string, body?: unknown): Promise<T> {
  const headers: Record<string, string> = { 'X-Aha-Request': '1' }
  const res = await fetch(
    '/api/' + path,
    body
      ? { method: 'POST', headers: { ...headers, 'Content-Type': 'application/json' }, body: JSON.stringify(body) }
      : { headers },
  )
  if (!res.ok) throw Error((await res.json().catch(() => ({}))).message || '请求失败，请检查本地服务')
  return res.json()
}
