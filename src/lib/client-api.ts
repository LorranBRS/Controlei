// Helper de fetch para componentes cliente
export class ApiError extends Error {
  constructor(public status: number, public body: Record<string, any>) {
    super(body?.error ?? "Erro inesperado");
  }
}

export async function api<T = any>(url: string, init?: { method?: string; body?: unknown }): Promise<T> {
  const res = await fetch(url, {
    method: init?.method ?? "GET",
    headers: init?.body ? { "Content-Type": "application/json" } : undefined,
    body: init?.body ? JSON.stringify(init.body) : undefined,
  });
  const body = res.headers.get("content-type")?.includes("json") ? await res.json() : {};
  if (res.status === 401 && typeof window !== "undefined" && !url.startsWith("/api/auth")) {
    window.location.href = `/login?expired=1&next=${encodeURIComponent(window.location.pathname)}`;
  }
  if (!res.ok) throw new ApiError(res.status, body);
  return body as T;
}
