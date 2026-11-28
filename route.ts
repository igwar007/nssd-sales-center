import { NextRequest, NextResponse } from 'next/server';
import { loadCityDashboardData } from '@/lib/sheetsParser';

export const dynamic = 'force-dynamic';

async function sendTelegramMessage(chatId: number | string, text: string, replyMarkup?: unknown) {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  if (!token) return;
  await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      chat_id: chatId,
      text,
      parse_mode: 'HTML',
      reply_markup: replyMarkup,
    }),
  });
}

async function sendSummary(chatId: number | string, reqUrl: string) {
  const data = await loadCityDashboardData('ЦЕНТР', 'Москва');
  if (!data.ok || !data.ppSummary) {
    await sendTelegramMessage(chatId, 'Не удалось получить сводку из таблицы.');
    return;
  }
  const s = data.ppSummary;
  const origin = new URL(reqUrl).origin;
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || origin;

  const empLines = Object.entries(data.ppEmployees || {})
    .map(([mgr, e]) => {
      const pct = e.planQty > 0 ? ((e.factQty / e.planQty) * 100).toFixed(1) : '0.0';
      return `• <b>${mgr}</b>: ${e.factQty}/${e.planQty} (${pct}%) — ${Math.round(e.factMoney).toLocaleString('ru-RU')} ₽ (ДУ: ${e.duQty}, ВКИ: ${e.vkiQty})`;
    })
    .join('\n');

  const msg =
    `📊 <b>ОП МОСКВА — СВОДКА (ПП ноябрь 2026)</b>\n` +
    `🕒 Время: <code>${data.serverTime}</code>\n\n` +
    `🎯 План продаж: <b>${s.planMonth} оплат</b>\n` +
    `✅ Оплат на актуальную дату: <b>${s.contractsCount}</b> (${s.planPercent.toFixed(1)}%)\n` +
    `💰 Внесено денег: <b>${Math.round(s.totalMoney).toLocaleString('ru-RU')} ₽</b>\n` +
    `🧾 Средний чек: <b>${Math.round(s.avgCheck).toLocaleString('ru-RU')} ₽</b>\n` +
    `📑 ВКИ: <b>${s.contractsVKI}</b> | ДУ: <b>${s.contractsDU}</b>\n\n` +
    `👥 <b>Сотрудники (тариф 208 600):</b>\n${empLines}`;

  await sendTelegramMessage(chatId, msg, {
    inline_keyboard: [[{ text: '📱 Открыть Рабочий центр ОП', web_app: { url: appUrl } }]],
  });
}

export async function POST(req: NextRequest) {
  try {
    const update = await req.json();
    const msg = update?.message;
    if (msg?.text) {
      const chatId = msg.chat.id;
      const text = String(msg.text).trim();
      const appUrl = process.env.NEXT_PUBLIC_APP_URL || new URL(req.url).origin;

      if (text === '/start' || text === '/menu') {
        await sendTelegramMessage(
          chatId,
          '🏛 <b>РАБОЧИЙ ЦЕНТР ОТДЕЛОВ ПРОДАЖ НССД</b>\nКонтур: <b>ЦЕНТР • ЮГ • СЕВЕР</b>\n\nНажмите кнопку ниже для запуска дашборда:',
          {
            inline_keyboard: [
              [{ text: '📊 Открыть Рабочий центр ОП', web_app: { url: appUrl } }],
              [{ text: '📋 Сводка /summary', callback_data: 'summary' }],
            ],
          }
        );
      } else if (text === '/summary' || text.toLowerCase().includes('сводка')) {
        await sendSummary(chatId, req.url);
      }
    } else if (update?.callback_query?.data === 'summary') {
      await sendSummary(update.callback_query.message.chat.id, req.url);
    }
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ ok: true });
  }
}
