export interface Env {
  /** Workers AI, for reading receipt photos (Pari Plus). Optional so other copies can run without it. */
  AI?: Ai;
  /** Comma-separated user ids (Pari's author) whose kitties get Plus for free. */
  PLUS_OWNERS?: string;
  DB: D1Database;
  ASSETS: Fetcher;
  /** Secret: the token from @BotFather */
  BOT_TOKEN: string;
  /** Public URL of the Mini App. Optional: when unset, the URL the Worker is reached at is used. */
  APP_URL: string;
  /** Bot username without @ */
  BOT_USERNAME: string;
}
