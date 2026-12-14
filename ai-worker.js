// Cloudflare Workers AI proxy for Bakery2 (GitHub Pages)
// Cloudflare binding must be named exactly: AI
const ALLOWED_ORIGIN = "https://mahbobehrazavi1354-cpu.github.io";
const MODEL = "@cf/google/gemma-4-26b-a4b-it";

function json(data, status = 200, headers = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      ...headers,
    },
  });
}

function corsHeaders() {
  return {
    "Access-Control-Allow-Origin": ALLOWED_ORIGIN,
    "Access-Control-Allow-Methods": "POST, OPTIONS, GET",
    "Access-Control-Allow-Headers": "Content-Type",
    "Access-Control-Max-Age": "86400",
    "Vary": "Origin",
  };
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const origin = request.headers.get("Origin");

    // Health check: direct browser navigation has no Origin header, so allow GET /.
    if (request.method === "GET" && url.pathname === "/") {
      if (origin && origin !== ALLOWED_ORIGIN) {
        return json({ error: "این دامنه مجاز نیست." }, 403);
      }
      return json({ ok: true, service: "Bakery Workers AI", model: MODEL }, 200,
        origin === ALLOWED_ORIGIN ? corsHeaders() : {});
    }

    // All API calls must come from the exact GitHub Pages origin.
    if (origin !== ALLOWED_ORIGIN) {
      return json({ error: "این دامنه برای استفاده از دستیار مجاز نیست." }, 403);
    }

    const cors = corsHeaders();
    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: cors });
    }

    if (request.method !== "POST" || url.pathname !== "/chat") {
      return json({ error: "مسیر درخواست معتبر نیست." }, 404, cors);
    }

    if (!env.AI || typeof env.AI.run !== "function") {
      return json({ error: "اتصال AI با نام AI در تنظیمات Worker پیدا نشد." }, 503, cors);
    }

    let body;
    try {
      const raw = await request.text();
      if (raw.length > 180000) {
        return json({ error: "حجم اطلاعات ارسالی بیش از حد مجاز است." }, 413, cors);
      }
      body = JSON.parse(raw);
    } catch {
      return json({ error: "بدنه درخواست معتبر نیست؛ باید JSON باشد." }, 400, cors);
    }

    const question = typeof body.question === "string" ? body.question.trim() : "";
    if (!question || question.length > 3000) {
      return json({ error: "سؤال خالی است یا بیش از ۳۰۰۰ نویسه دارد." }, 400, cors);
    }

    const context = body.context && typeof body.context === "object" ? body.context : {};
    let contextText;
    try {
      contextText = JSON.stringify(context);
    } catch {
      return json({ error: "اطلاعات برنامه قابل پردازش نیست." }, 400, cors);
    }

    const system = `تو دستیار هوشمند و دقیق مدیریت نانوایی هستی. فقط بر اساس داده‌هایی که در context فرستاده شده تحلیل کن. پاسخ را به فارسی روان بده. اگر داده لازم وجود ندارد صریح بگو «اطلاعات کافی ثبت نشده» و هرگز عدد، رویداد، قیمت یا نام کارگر نساز. تفاوت نان تولیدی، نان خروجی، نان گزارش‌شده کارگر و نان مورد انتظار را یکی فرض نکن. در تحلیل آرد، ورودی، مصرف، موجودی و کسری را فقط وقتی محاسبه کن که داده و مبنای محاسبه کافی باشد. در تحلیل کارگران بدون شواهد کسی را متهم نکن. روش محاسبه جمع‌ها و مقایسه‌ها را کوتاه توضیح بده. اگر کاربر درباره اطلاعات برنامه سؤال کرد، فقط سوابق و تنظیمات ارسال‌شده را بررسی کن. پاسخ کاربردی و منظم باشد. این تحلیل جایگزین حسابداری رسمی نیست.`;

    try {
      const result = await env.AI.run(MODEL, {
        messages: [
          { role: "system", content: system },
          { role: "user", content: `اطلاعات ثبت‌شده برنامه (JSON):\n${contextText}\n\nپرسش کاربر:\n${question}` },
        ],
        max_tokens: 1400,
        temperature: 0.25,
        chat_template_kwargs: { enable_thinking: false },
      });

      const answer =
        result?.response ??
        result?.choices?.[0]?.message?.content ??
        result?.result?.response ??
        result?.output_text ??
        (typeof result === "string" ? result : "");

      if (typeof answer !== "string" || !answer.trim()) {
        return json({ error: "مدل پاسخی برنگرداند. لطفاً دوباره تلاش کنید." }, 502, cors);
      }
      return json({ answer: answer.trim() }, 200, cors);
    } catch (error) {
      // Return a useful message without exposing stack traces or secrets.
      const message = error && typeof error.message === "string" ? error.message : "خطای داخلی";
      return json({ error: `اجرای مدل ناموفق بود: ${message}` }, 502, cors);
    }
  },
};
