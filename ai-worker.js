// Cloudflare Workers AI proxy for the Persian Bakery Manager app.
// Keep the AI binding name exactly "AI" in Cloudflare Dashboard.
const ALLOWED_ORIGIN = "https://mahbobehrazavi1354-cpu.github.io"; // GitHub Pages origin for /Bakery2/
const MODEL = "@cf/google/gemma-4-26b-a4b-it";

function corsHeaders(origin) {
  return {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Vary": "Origin"
  };
}
function json(data, status, headers = {}) {
  return new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json; charset=utf-8", ...headers } });
}
export default {
  async fetch(request, env) {
    const origin = request.headers.get("Origin") || "";
    const allowed = ALLOWED_ORIGIN === "*" || origin === ALLOWED_ORIGIN;
    if (!allowed) return json({ error: "این دامنه برای استفاده از دستیار مجاز نشده است. مقدار ALLOWED_ORIGIN را در فایل Worker اصلاح کنید." }, 403);
    const cors = corsHeaders(origin);
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
    const url = new URL(request.url);
    if (request.method === "GET" && url.pathname === "/") return json({ ok: true, service: "Bakery Workers AI", model: MODEL }, 200, cors);
    if (request.method !== "POST" || url.pathname !== "/chat") return json({ error: "مسیر درخواست معتبر نیست." }, 404, cors);
    if (!env.AI || typeof env.AI.run !== "function") return json({ error: "AI binding با نام AI به این Worker متصل نشده است." }, 503, cors);
    let body;
    try {
      const raw = await request.text();
      if (raw.length > 180000) return json({ error: "حجم اطلاعات ارسالی بیش از حد مجاز است." }, 413, cors);
      body = JSON.parse(raw);
    } catch (_) { return json({ error: "بدنه درخواست معتبر نیست." }, 400, cors); }
    const question = typeof body.question === "string" ? body.question.trim() : "";
    if (!question || question.length > 3000) return json({ error: "سؤال خالی یا بیش از حد طولانی است." }, 400, cors);
    const context = body.context && typeof body.context === "object" ? body.context : {};
    const contextText = JSON.stringify(context);
    const system = `تو دستیار هوشمند و دقیق مدیریت نانوایی هستی. فقط بر اساس داده‌هایی که کاربر در context فرستاده تحلیل کن. زبان پاسخ فارسی روان باشد. اعداد را با تاریخ مربوطه ذکر کن. اگر داده لازم وجود ندارد صریح بگو «اطلاعات کافی ثبت نشده» و هرگز عدد، رویداد، قیمت یا نام کارگر نساز. تفاوت «نان تولیدی»، «نان خروجی»، «نان گزارش‌شده کارگر» و «نان مورد انتظار کارفرما» را یکی فرض نکن. در تحلیل آرد، ورودی، مصرف، موجودی و کسری را فقط وقتی محاسبه کن که داده و مبنای محاسبه کافی باشد. در تحلیل کارگران، گزارش را به‌عنوان داده ثبت‌شده توصیف کن و بدون شواهد، کسی را متهم نکن. اگر مقایسه یا جمعی انجام می‌دهی روش محاسبه را کوتاه توضیح بده. اگر کاربر درباره اطلاعات برنامه سؤال کرد، سوابق روزانه و تنظیمات ارسال‌شده را بررسی کن. پاسخ را کاربردی، با تیتر و فهرست کوتاه ارائه بده. این تحلیل جایگزین حسابداری رسمی نیست.`;
    try {
      const result = await env.AI.run(MODEL, {
        messages: [
          { role: "system", content: system },
          { role: "user", content: `اطلاعات ثبت‌شده برنامه (JSON):\n${contextText}\n\nپرسش کاربر:\n${question}` }
        ],
        max_tokens: 1400,
        temperature: 0.25
      });
      const answer = (result && (result.response || result.result?.response || result.output_text)) || (typeof result === "string" ? result : "");
      if (!answer) return json({ error: "مدل پاسخی برنگرداند. دوباره تلاش کنید." }, 502, cors);
      return json({ answer }, 200, cors);
    } catch (err) {
      return json({ error: "اجرای مدل ناموفق بود: " + (err && err.message ? err.message : "خطای داخلی") }, 502, cors);
    }
  }
};
