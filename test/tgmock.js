// Імітація Telegram Bot API для локальних тестів: запам'ятовує всі виклики.
export const calls = [];
globalThis.__HETMERP_TG = async (method, payload) => {
  calls.push({ method, payload });
  if (method === 'getMe') return { username: 'hetmerp_test_bot' };
  if (method === 'setWebhook' || method === 'setMyCommands' || method === 'answerCallbackQuery') return true;
  return { message_id: calls.length };
};
