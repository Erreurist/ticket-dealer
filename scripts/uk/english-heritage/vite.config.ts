import { defineUserscript } from '../../_shared/define-userscript';

export default defineUserscript({
    name: 'English Heritage Auto Fill',
    match: [
        '*://*.english-heritage.org.uk/*',
        '*://*.ventrata.com/*',
    ],
    callerUrl: import.meta.url,
});