const HEADERS = {
  "Content-Type": "application/json",
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type"
};

export async function handler(event) {
  if (event.httpMethod === "OPTIONS") {
    return { statusCode: 204, headers: HEADERS, body: "" };
  }

  if (event.httpMethod !== "POST") {
    return {
      statusCode: 405,
      headers: HEADERS,
      body: JSON.stringify({ error: "Method Not Allowed" })
    };
  }

  const apiKey = (process.env.GEMINI_API_KEY || "").trim();
  if (!apiKey) {
    return {
      statusCode: 500,
      headers: HEADERS,
      body: JSON.stringify({ reply: "Falta configurar GEMINI_API_KEY en Netlify." })
    };
  }

  try {
    const body = JSON.parse(event.body || "{}");
    const rawMessages = Array.isArray(body.messages) ? body.messages : [];

    const contents = rawMessages
      .map((m) => ({
        role: m.role === "assistant" ? "model" : "user",
        parts: [{ text: String(m.text ?? m.content ?? "").trim() }]
      }))
      .filter((m) => m.parts[0].text.length > 0);

    if (contents.length === 0 && body.message) {
      contents.push({
        role: "user",
        parts: [{ text: String(body.message).trim() }]
      });
    }

    if (contents.length === 0) {
      return {
        statusCode: 400,
        headers: HEADERS,
        body: JSON.stringify({
          reply: "Escribe tu consulta o datos de instalación para continuar."
        })
      };
    }

    const model = (process.env.GEMINI_MODEL || "gemini-3.5-flash-lite").trim();
    const apiVersion = (process.env.GEMINI_API_VERSION || "v1beta").trim();
    const url = `https://generativelanguage.googleapis.com/${apiVersion}/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;

    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        systemInstruction: {
          parts: [
            {
              text: [
                "Eres el asistente de SIS Internet (Soluciones Inalámbricas del Sureste) en Mérida y Kanasín.",
                "Responde en español, breve y claro.",
                "Si piden alta o instalación, solicita nombre completo, dirección con CP, ciudad, teléfono y correo.",
                "Planes: Home 10 MB ($250 pronto pago / $301 lista), Family 20 MB ($310 pronto pago / $361 lista), Gamer hasta 30 MB ($421), Premium hasta 50 MB ($472), V30 Asimétrico ($421), Enlace 100 Mbps ($3,999 + IVA), Dedicado 200 Mbps ($9,278 + IVA). Instalación base mástil < 6 m: $700 MXN."
              ].join(" ")
            }
          ]
        },
        contents
      })
    });

    const data = await response.json().catch(() => ({}));
    const reply = data?.candidates?.[0]?.content?.parts
      ?.map((p) => p.text || "")
      .join("")
      .trim();

    if (!response.ok || !reply) {
      const apiMsg = data?.error?.message || "Respuesta vacía de Gemini";
      return {
        statusCode: 502,
        headers: HEADERS,
        body: JSON.stringify({
          reply: `Error de Gemini API (${response.status}): ${apiMsg}`
        })
      };
    }

    return {
      statusCode: 200,
      headers: HEADERS,
      body: JSON.stringify({ reply, model })
    };
  } catch {
    return {
      statusCode: 500,
      headers: HEADERS,
      body: JSON.stringify({
        reply: "Error interno en el chat. Puedes enviar tu solicitud por correo o WhatsApp."
      })
    };
  }
}
