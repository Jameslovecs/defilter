import { env } from "cloudflare:workers";
import { handleApi, type Bindings } from "../../../lib/server";
export const dynamic = "force-dynamic";
const handler = (request: Request) =>
  handleApi(request, env as unknown as Bindings);
export { handler as GET, handler as POST, handler as PATCH, handler as DELETE };
