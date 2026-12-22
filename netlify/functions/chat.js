const SYSTEM_PROMPT = `Eres el asistente de SIS Internet (Soluciones Inalámbricas del Sureste) en Mérida y Kanasín, Yucatán.
Responde en español, breve y directo.
Paquetes principales:
- Plan Home (10 MB): $250 pronto pago / $301 lista (instalación base $700 mástil < 6 m).
- Plan Family (20 MB): $310 pronto pago / $361 lista.
- Plan Gamer (hasta 30 MB): $421/mes.
- Plan Premium (hasta 50 MB): $472/mes.
- V30 Asimétrico (30 Mbps): $421/mes.
- Enlace 100 Mbps: $3,999 + IVA.
- Enlace 200 Mbps: $9,278 + IVA.
WhatsApp de atención: 999 232 3688. Portal WispHub: clientes.wisphub.net.
Si el cliente quiere contratar, pide nombre, dirección completa (calle, número, colonia, CP), ciudad, teléfono y correo.`;

exports.handler = async (event) => {
  const headers = {
    "Content-Type": "application/json",
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "Content-Type",
    "Access-Control-Allow-Methods": "POST, OPTIONS"
  };

  if (event.httpMethod === "OPTIONS") {
    return { statusCode: 204, headers, body: "" };
  }

  if (event.httpMethod !== "POST") {
    return { statusCode: 405, headers, body: JSON.stringify({ error: "Method not allowed" }) };
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return {
      statusCode: 500,
      headers,
      body: JSON.stringify({ reply: "Falta configurar GEMINI_API_KEY en Netlify." })
    };
  }

  try {
    const { messages = [] } = JSON.parse(event.body || "{}");
    const contents = messages
      .filter((m) => m && typeof m.text === "string" && m.text.trim())
      .slice(-12)
      .map((m) => ({
        role: m.role === "assistant" ? "model" : "user",
        parts: [{ text: m.text.trim() }]
      }));

    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
          contents
        })
      }
    );

    const data = await response.json();
    if (!response.ok) {
      const apiMsg = data?.error?.message || `Error HTTP ${response.status}`;
      return {
        statusCode: 200,
        headers,
        body: JSON.stringify({ reply: `Error de Gemini API: ${apiMsg}` })
      };
    }

    const reply =
      data?.candidates?.[0]?.content?.parts
        ?.map((p) => p.text || "")
        .join("")
        .trim() || "No se recibió texto de respuesta.";

    return { statusCode: 200, headers, body: JSON.stringify({ reply }) };
  } catch (err) {
    return {
      statusCode: 200,
      headers,
      body: JSON.stringify({ reply: `Error interno en chat.js: ${err.message}` })
    };
  }
};
