// Test harness only. Never deployed. Production identity is supplied by Sites.
import { handleApi, type Bindings } from "../lib/server";
export default {
  fetch(request: Request, env: Bindings) {
    return handleApi(request, env);
  },
};
