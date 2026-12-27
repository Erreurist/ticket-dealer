import { defineUserscript } from '../../_shared/define-userscript';

export default defineUserscript({
    name: 'Munch Ticket Auto',
    match: ['*://*.munch.no/*'],
    callerUrl: import.meta.url,
});