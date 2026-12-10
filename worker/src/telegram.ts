// Minimal Telegram Bot API client.

export class TelegramError extends Error {
  constructor(
    public method: string,
    public code: number,
    public description: string,
    public parameters: { migrate_to_chat_id?: number; retry_after?: number } = {},
  ) {
    super(`${method}: ${code} ${description}`);
  }
}

export type Fetcher = (url: string, init: RequestInit) => Promise<Response>;

export class Bot {
  constructor(
    private token: string,
    private fetcher: Fetcher = (u, i) => fetch(u, i),
  ) {}

  async call<T = unknown>(method: string, params: Record<string, unknown> = {}): Promise<T> {
    const res = await this.fetcher(`https://api.telegram.org/bot${this.token}/${method}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(params),
    });
    const body = (await res.json().catch(() => ({}))) as { ok?: boolean; result?: T; error_code?: number; description?: string; parameters?: Record<string, number> };
    if (!body.ok) throw new TelegramError(method, body.error_code ?? res.status, body.description ?? "unknown", body.parameters ?? {});
    return body.result as T;
  }

  /** Multipart call, for methods that upload files. */
  async upload<T = unknown>(method: string, form: FormData): Promise<T> {
    const res = await this.fetcher(`https://api.telegram.org/bot${this.token}/${method}`, { method: "POST", body: form });
    const body = (await res.json().catch(() => ({}))) as { ok?: boolean; result?: T; error_code?: number; description?: string };
    if (!body.ok) throw new TelegramError(method, body.error_code ?? res.status, body.description ?? "unknown");
    return body.result as T;
  }

  /** Sends a message; returns false instead of throwing when the user can't be reached. */
  async tryMessage(chatId: number, text: string, extra: Record<string, unknown> = {}): Promise<boolean> {
    try {
      await this.call("sendMessage", { chat_id: chatId, text, parse_mode: "HTML", ...extra });
      return true;
    } catch (e) {
      if (e instanceof TelegramError && (e.code === 403 || e.code === 400)) return false;
      throw e;
    }
  }
}

export function escapeHtml(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}
