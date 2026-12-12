const Anthropic = require("@anthropic-ai/sdk");

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

const MODEL = "claude-sonnet-5-5";

exports.handler = async function (event) {
  if (event.httpMethod !== "POST") {
    return { statusCode: 405, body: "Method Not Allowed" };
  }

  try {
    const body = JSON.parse(event.body);

    const prompt = body.prompt || "";
    if (!prompt && !body.pdf) {
      return {
        statusCode: 400,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ error: "Falta el prompt" }),
      };
    }

    // CV generation = heavy (2000), everything else (diagnóstico) = 1500
    const isCV =
      prompt.includes("Reescribe este CV") ||
      prompt.includes("CV A REESCRIBIR") ||
      prompt.includes("CV BASE") ||
      prompt.includes("Devuelve SOLO el CV");
    const maxTokens = isCV ? 2000 : 1500;

    let messages;

    if (body.pdf) {
      messages = [
        {
          role: "user",
          content: [
            {
              type: "document",
              source: {
                type: "base64",
                media_type: "application/pdf",
                data: body.pdf,
              },
            },
            {
              type: "text",
              text: prompt,
            },
          ],
        },
      ];
    } else {
      messages = [{ role: "user", content: prompt }];
    }

    const response = await client.messages.create({
      model: MODEL,
      max_tokens: maxTokens,
      system:
        body.system ||
        "Eres un asistente experto en recursos humanos y optimizacion de CVs para el mercado laboral mexicano.",
      messages,
    });

    const text = response.content
      .filter((b) => b.type === "text")
      .map((b) => b.text)
      .join("");

    return {
      statusCode: 200,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text }),
    };
  } catch (err) {
    console.error("Error:", err);
    return {
      statusCode: 500,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ error: err.message }),
    };
  }
};
