import "dotenv/config";
import { serve } from "@hono/node-server";

import { createApp } from "./app";
import { assertNoClientSecretLeaks } from "./config/env";

assertNoClientSecretLeaks(process.env);

const rawPort = Number(process.env["PORT"] ?? "3001");
const port = Number.isInteger(rawPort) && rawPort > 0 && rawPort <= 65535 ? rawPort : 3001;
const hostname = process.env["HOST"] ?? "127.0.0.1";

const app = createApp();

serve(
  {
    fetch: app.fetch,
    port,
    hostname,
  },
  (info) => {
    console.info(
      JSON.stringify({
        level: "info",
        event: "dev_api_listening",
        url: `http://${info.address}:${info.port}/api/health`,
      }),
    );
  },
);
