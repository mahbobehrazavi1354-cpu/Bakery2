راهنمای نصب Worker اصلاح‌شده

1) فایل ai-worker.js را باز کنید و تمام کد آن را کپی کنید.
2) در Cloudflare وارد Workers & Pages شوید و Worker با نام bakery-ai را باز کنید.
3) وارد بخش Edit code شوید؛ کد قبلی را کامل پاک کنید و کد جدید را جایگزین کنید.
4) مطمئن شوید AI binding با نام دقیق AI متصل است.
5) Save and Deploy را بزنید.
6) آدرس اصلی Worker را در مرورگر باز کنید. باید یک JSON شامل ok:true و service ببینید.

نکته: باز کردن مستقیم آدرس اصلی فقط تست سلامت Worker است. مسیر /chat فقط درخواست POST از سایت زیر را می‌پذیرد:
https://mahbobehrazavi1354-cpu.github.io

مدل فعلی: @cf/google/gemma-4-26b-a4b-it
