export async function handler(event) {
  if (event.httpMethod !== "POST") {
    return { statusCode: 405, body: JSON.stringify({ error: "Method Not Allowed" }) };
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return {
      statusCode: 500,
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
      contents.push({ role: "user", parts: [{ text: String(body.message).trim() }] });
    }

    if (contents.length === 0) {
      return {
        statusCode: 400,
        body: JSON.stringify({ reply: "Escribe tu consulta o datos de instalación para continuar." })
      };
    }

    const model = process.env.GEMINI_MODEL || "gemini-2.5-flash";
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`;

    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        systemInstruction: {
          parts: [{
            text: "Eres el asistente de SIS Internet (Soluciones Inalámbricas del Sureste) en Mérida y Kanasín. Responde en español, breve y claro. Si piden alta o instalación, solicita nombre completo, dirección con CP, ciudad, teléfono y correo."
          }]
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
      return {
        statusCode: 502,
        body: JSON.stringify({
          reply: "No se pudo generar respuesta de IA en este momento. Usa 'Enviar solicitud por correo' o WhatsApp (999 232 3688)."
        })
      };
    }

    return {
      statusCode: 200,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reply })
    };
  } catch {
    return {
      statusCode: 500,
      body: JSON.stringify({
        reply: "Error interno en el chat. Puedes enviar tu solicitud por correo o WhatsApp."
      })
    };
  }
}
