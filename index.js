import app from "./src/app.js";
import { env } from "./src/config/env.js";

app.listen(Number(env.PORT), () => {
  console.log(`Server running on port ${env.PORT}`);
});
