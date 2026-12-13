export async function onRequestPost(context) {
  const { request, env } = context;

  try {
    const body = await request.json();
    const contact = (body.contact || "").trim();

    if (!contact) {
      return new Response(JSON.stringify({ ok: false, error: "Contact is required" }), {
        status: 400,
        headers: { "Content-Type": "application/json" }
      });
    }

    const payload = {
      contact,
      language: body.language || "es",
      monthlyLeads: body.monthlyLeads || "N/A",
      responseDelay: body.responseDelay || "N/A",
      estimatedMonthlyLoss: body.estimatedMonthlyLoss || "N/A",
      submittedAt: new Date().toISOString()
    };

    const tasks = [];

    // 1. Send email notification via Resend (if RESEND_API_KEY is configured)
    if (env.RESEND_API_KEY && env.NOTIFY_EMAIL) {
      tasks.push(
        fetch("https://api.resend.com/emails", {
          method: "POST",
          headers: {
            "Authorization": `Bearer ${env.RESEND_API_KEY}`,
            "Content-Type": "application/json"
          },
          body: JSON.stringify({
            from: env.FROM_EMAIL || "ClaraFlow Leads <onboarding@resend.dev>",
            to: [env.NOTIFY_EMAIL],
            subject: `Nuevo Lead ClaraFlow: ${contact}`,
            html: `
              <h2>Nuevo Prospecto desde ClaraFlow</h2>
              <p><strong>Contacto (WhatsApp / Email):</strong> ${payload.contact}</p>
              <p><strong>Idioma:</strong> ${payload.language.toUpperCase()}</p>
              <hr />
              <h3>Datos de su Calculadora ROI:</h3>
              <ul>
                <li><strong>Consultas mensuales:</strong> ${payload.monthlyLeads}</li>
                <li><strong>Tiempo de respuesta actual:</strong> ${payload.responseDelay}</li>
                <li><strong>Pérdida mensual estimada:</strong> ${payload.estimatedMonthlyLoss}</li>
              </ul>
              <p><small>Recibido: ${payload.submittedAt}</small></p>
            `
          })
        })
      );
    }

    // 2. Optional: Forward to n8n / Google Sheets / Zoho Webhook (if LEAD_WEBHOOK_URL is configured)
    if (env.LEAD_WEBHOOK_URL) {
      tasks.push(
        fetch(env.LEAD_WEBHOOK_URL, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload)
        })
      );
    }

    await Promise.allSettled(tasks);

    return new Response(JSON.stringify({ ok: true }), {
      status: 200,
      headers: { "Content-Type": "application/json" }
    });
  } catch (err) {
    return new Response(JSON.stringify({ ok: false, error: "Server error" }), {
      status: 500,
      headers: { "Content-Type": "application/json" }
    });
  }
}