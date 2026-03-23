import dotenv from "dotenv";
import express from "express";
import cors from "cors";
import aiRouter from "./routes/ai.js";
import copilotRouter from "./routes/copilot.js";

dotenv.config();

const app = express();
const port = Number(process.env.PORT ?? 3002);
const frontendOrigin = process.env.FRONTEND_ORIGIN ?? "http://localhost:5173";

app.use(
  cors({
    origin: frontendOrigin
  })
);
app.use(express.json({ limit: "1mb" }));

app.get("/health", (_req, res) => {
  res.json({
    ok: true,
    service: "qwen-frontdesk-ai-backend"
  });
});

app.use("/api", aiRouter);
app.use("/api/copilot", copilotRouter);

app.listen(port, () => {
  console.log(`qwen-frontdesk-ai backend running at http://localhost:${port}`);
});
