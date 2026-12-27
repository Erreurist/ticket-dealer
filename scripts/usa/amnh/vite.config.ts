import { defineUserscript } from '../../_shared/define-userscript';

export default defineUserscript({
    name: 'AMNH Auto Checkout',
    match: ['*://tickets.amnh.org/*'],
    callerUrl: import.meta.url,
});