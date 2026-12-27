import { defineUserscript } from '../../_shared/define-userscript';

export default defineUserscript({
    name: 'Norway Cable Car — Ticket Auto',
    match: ['https://t.iticket.com/*'],
    callerUrl: import.meta.url,
});