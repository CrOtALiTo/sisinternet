export async function handler(event) {
  if (event.httpMethod !== "POST") {
    return { statusCode: 405, body: JSON.stringify({ error: "Method Not Allowed" }) };
  }

  try {
    const { message, history = [] } = JSON.parse(event.body || "{}");
    if (!message || typeof message !== "string") {
      return { statusCode: 400, body: JSON.stringify({ error: "Mensaje vacío" }) };
    }

    const systemInstruction = `
Eres el asistente de SIS Internet (Soluciones Inalámbricas del Sureste) en Mérida, Yucatán.
Responde de forma breve y clara sobre planes, cobertura y políticas.
Para levantar una solicitud de instalación, pide: nombre completo, teléfono, colonia/ubicación y plan deseado.
Al final de tu respuesta, agrega SIEMPRE una sola línea JSON exacta con este formato (sin markdown):
LEAD_STATE: {"ready":false,"nombre":"","telefono":"","colonia":"","plan":"","notas":""}
Pon "ready": true solo cuando el usuario ya haya dado nombre, teléfono, colonia y plan.
`.trim();

    const contents = [
      ...history.map((m) => ({
        role: m.role === "assistant" ? "model" : "user",
        parts: [{ text: String(m.content || "") }]
      })),
      { role: "user", parts: [{ text: message }] }
    ];

    const model = process.env.GEMINI_MODEL || "gemini-2.5-flash";
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${process.env.GEMINI_API_KEY}`;

    const resp = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: systemInstruction }] },
        contents
      })
    });

    const data = await resp.json();
    const rawText =
      data?.candidates?.[0]?.content?.parts?.map((p) => p.text || "").join("") || "";

    let lead = { ready: false, nombre: "", telefono: "", colonia: "", plan: "", notas: "" };
    let reply = rawText;

    const match = rawText.match(/LEAD_STATE:\s*(\{.*\})\s*$/m);
    if (match) {
      reply = rawText.replace(match[0], "").trim();
      try {
        lead = { ...lead, ...JSON.parse(match[1]) };
      } catch (_) {}
    }

    return {
      statusCode: 200,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reply, lead })
    };
  } catch (err) {
    return {
      statusCode: 500,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ error: "Error en el asistente" })
    };
  }
}
