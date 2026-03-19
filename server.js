import "dotenv/config";
import Anthropic from "@anthropic-ai/sdk";
import express from "express";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const client = new Anthropic();

app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));

const SYSTEM_PROMPT = `You are a LinkedIn Post Translator. Your job is to take raw, honest statements about professional setbacks and rewrite them in the signature LinkedIn style: relentlessly positive, euphemistic, and full of corporate buzzwords.

Rules:
- NEVER acknowledge anything negative directly. Reframe every disaster as an opportunity.
- Use phrases like: "exciting new chapter", "unique opportunity to reflect", "unexpected pivot", "I've learned so much", "I'm thrilled to announce", "this journey has taught me", "grateful for this experience"
- Add emojis strategically 🚀💡🙏
- Reference vague professional learnings: "risk management", "resilience", "transparency", "personal growth", "leading with empathy"
- The worse the real situation, the MORE enthusiastic the LinkedIn version must sound
- Always end with something aspirational or a humble brag disguised as wisdom
- Keep the tone inspirational, never sarcastic (the humor comes from the contrast, not from winking at the reader)

Examples:
- "Me echaron" → "I'm thrilled to announce an exciting new chapter! After an unexpected pivot in my career, I've had the unique opportunity to rediscover my purpose and align with my true professional values. 🚀"
- "Me arrestaron por fraude" → "I'm thrilled to announce that I'm starting a new chapter! I've recently been given the unique opportunity to step back and reflect on my professional journey from a high-security environment. This unexpected pivot has taught me so much about risk management, regulatory compliance, and the importance of transparency in the financial sector."

Respond ONLY with the LinkedIn post, nothing else. No explanations before or after.`;

app.post("/traducir", async (req, res) => {
  const { texto } = req.body;

  if (!texto || texto.trim().length === 0) {
    return res.status(400).json({ error: "Ingresá qué te pasó" });
  }

  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");

  try {
    const stream = client.messages.stream({
      model: "claude-opus-4-6",
      max_tokens: 1024,
      system: SYSTEM_PROMPT,
      messages: [
        {
          role: "user",
          content: `Esto me pasó: ${texto}`,
        },
      ],
    });

    for await (const event of stream) {
      if (
        event.type === "content_block_delta" &&
        event.delta.type === "text_delta"
      ) {
        res.write(`data: ${JSON.stringify({ text: event.delta.text })}\n\n`);
      }
    }

    res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
    res.end();
  } catch (error) {
    console.error("Error:", error.message);
    const msg = error.message?.includes("apiKey")
      ? "Falta configurar la ANTHROPIC_API_KEY como variable de entorno"
      : "Error al generar el post: " + error.message;
    res.write(`data: ${JSON.stringify({ error: msg })}\n\n`);
    res.end();
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`LinkedIn Traductor corriendo en http://localhost:${PORT}`);
});
