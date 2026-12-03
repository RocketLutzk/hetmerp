import { handle, sendJson, clearSession } from './_lib.js';
export default handle(async (req, res) => { clearSession(res); sendJson(res, 200, { ok: true }); });
