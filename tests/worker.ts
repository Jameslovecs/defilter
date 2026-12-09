// Test harness only. Never deployed. Production verifies Firebase ID tokens.
import { handleApi, type Bindings } from "../lib/server";
export default {
  fetch(request: Request, env: Bindings) {
    return handleApi(request, env);
  },
};
