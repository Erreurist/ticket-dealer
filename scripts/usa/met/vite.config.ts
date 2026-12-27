import { defineUserscript } from '../../_shared/define-userscript';

export default defineUserscript({
    name: 'Met Auto Checkout',
    match: ['*://engage.metmuseum.org/*'],
    callerUrl: import.meta.url,
});