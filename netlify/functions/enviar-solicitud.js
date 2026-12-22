import nodemailer from "nodemailer";

export async function handler(event) {
  if (event.httpMethod !== "POST") {
    return { statusCode: 405, body: JSON.stringify({ ok: false, error: "Method Not Allowed" }) };
  }

  try {
    const { nombre, telefono, colonia, plan, notas = "", historial = [] } = JSON.parse(
      event.body || "{}"
    );

    if (!nombre || !telefono || !colonia || !plan) {
      return {
        statusCode: 400,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ok: false, error: "Completa nombre, teléfono, colonia y plan." })
      };
    }

    const transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST || "smtp.hostinger.com",
      port: Number(process.env.SMTP_PORT || 465),
      secure: (process.env.SMTP_SECURE || "true") === "true",
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS
      }
    });

    const transcript = Array.isArray(historial) && historial.length
      ? "\n--- Conversación ---\n" +
        historial.map((m) => `${m.role}: ${m.content}`).join("\n")
      : "";

    await transporter.sendMail({
      from: `"SIS Internet Web" <${process.env.SMTP_USER}>`,
      to: process.env.MAIL_TO || "servicioalcliente@sisinternet.com.mx",
      subject: `Solicitud de instalación - ${nombre} (${colonia})`,
      text: [
        `Nombre: ${nombre}`,
        `Teléfono: ${telefono}`,
        `Colonia / Ubicación: ${colonia}`,
        `Plan: ${plan}`,
        `Notas: ${notas || "Sin notas"}`,
        transcript
      ].join("\n")
    });

    return {
      statusCode: 200,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ok: true })
    };
  } catch (err) {
    return {
      statusCode: 500,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ok: false, error: "Fallo al enviar por SMTP." })
    };
  }
}
