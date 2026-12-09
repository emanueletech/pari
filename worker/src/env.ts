export interface Env {
  DB: D1Database;
  ASSETS: Fetcher;
  /** Secret: the token from @BotFather */
  BOT_TOKEN: string;
  /** Public URL of the Mini App. Optional: when unset, the URL the Worker is reached at is used. */
  APP_URL: string;
  /** Bot username without @ */
  BOT_USERNAME: string;
}
