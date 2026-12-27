// ==========================================
// English Heritage Auto Fill
// 1. 景点页自动点 Book early
// 2. 用户手动选日期/票数/时间 + 点第一个 Continue
// 3. 脚本接管：自动点剩余 Continue → 填信息 → 勾选 → promo → Pay Now
// ==========================================

const INFO = {
    firstName: 'James',
    lastName: 'Xu',
    emailAddress: 'auselessxinfeng@proton.me',
    phoneNumber: '7769090186',
    country: 'United Kingdom',
    streetAddress: "85 St Stephen's St",
    city: 'Bristol',
    state: 'England',
    postalCode: 'BS1S 8YN',
    promoCode: 'GNGR81',
};

const sleep = (ms: number) => new Promise<void>(r => setTimeout(r, ms));

type State = 'idle' | 'wait_user' | 'auto' | 'info' | 'done';
let state: State = 'idle';
let bookClicked = false;
let lastContinueClick = 0;
let autoContinueCount = 0;
const MAX_AUTO_CONTINUE = 10;
let isScriptClick = false;

const inIframe = window !== window.top;
console.log(`🎩 EH 脚本已加载${inIframe ? ' [iframe]' : ''}`, location.href);

// ========== 用户点击监听：用 composedPath 穿透 shadow DOM ==========
document.addEventListener('click', handleUserClick, true);

function handleUserClick(e: MouseEvent) {
    if (isScriptClick) return;
    const path = typeof e.composedPath === 'function' ? e.composedPath() : [e.target];
    for (const node of path) {
        if (!(node instanceof HTMLElement)) continue;
        if (!node.matches || !node.matches('[data-cy="footer-button"]')) continue;

        const title = node.getAttribute('title');
        console.log(`👆 footer-button title=${title} state=${state}`);

        if (title === 'Continue' && state !== 'auto' && state !== 'info' && state !== 'done') {
            console.log('👤 用户点击 Continue → 接管');
            state = 'auto';
            lastContinueClick = Date.now();
            autoContinueCount = 0;
        }
        break;
    }
}

// ========== 主轮询 ==========
setInterval(() => {
    // 1. 信息页
    if (state !== 'info' && state !== 'done') {
        const firstName = document.getElementById('firstName') || findDeep('#firstName');
        if (firstName) {
            state = 'info';
            console.log('📝 检测到信息页，开始填写');
            handleInfoPage().catch(err => {
                console.error('❌ 填写出错:', err);
                state = 'auto';
            });
            return;
        }
    }

    // 2. 初始页 Book early
    if (state === 'idle' && !bookClicked) {
        const bookBtn = document.querySelector('a.click2');
        if (bookBtn) {
            console.log('🎫 点击 Book early');
            simulateRealClick(bookBtn);
            bookClicked = true;
            state = 'wait_user';
        }
        return;
    }

    // 3. 自动点 Continue
    if (state === 'auto') {
        if (autoContinueCount >= MAX_AUTO_CONTINUE) return;
        if (Date.now() - lastContinueClick < 1200) return;
        const btn = findContinueButton();
        if (btn) {
            console.log(`➡️ 自动点击 Continue #${autoContinueCount + 1}`);
            simulateRealClick(btn);
            lastContinueClick = Date.now();
            autoContinueCount++;
        }
    }
}, 600);

// ========== 信息页填写 ==========
// ========== 信息页填写 ==========
// ========== 信息页填写 ==========
async function handleInfoPage() {
    await sleep(500);

    for (const [id, val] of [
        ['firstName', INFO.firstName],
        ['lastName', INFO.lastName],
        ['emailAddress', INFO.emailAddress],
        ['phoneNumber', INFO.phoneNumber],
    ] as Array<[string, string]>) {
        const el = await waitForEl(`#${id}`) as HTMLInputElement | null;
        if (el) {
            setInputValue(el, val);
            console.log(`✅ ${id} = ${val}`);
        } else {
            console.log(`⚠️ 未找到 ${id}`);
        }
        await sleep(150);
    }

    const countryInput = await waitForEl('#country-input') as HTMLInputElement | null;
    if (countryInput) {
        const ok = await selectCombobox(countryInput, INFO.country, INFO.country);
        console.log(ok ? `✅ country = ${INFO.country}` : `⚠️ country 选择失败`);
    } else {
        console.log('⚠️ 未找到 country-input');
    }
    await sleep(500);

    const streetInput = await waitForEl('#streetAddress-input') as HTMLInputElement | null;
    if (streetInput) {
        const ok = await selectCombobox(streetInput, INFO.streetAddress, '85 st stephen');
        console.log(ok ? `✅ streetAddress = ${streetInput.value}` : `⚠️ streetAddress 选择失败`);
    } else {
        console.log('⚠️ 未找到 streetAddress-input');
    }
    await sleep(300);

    for (const [id, val] of [
        ['city', INFO.city],
        ['state', INFO.state],
        ['postalCode', INFO.postalCode],
    ] as Array<[string, string]>) {
        const el = await waitForEl(`#${id}`) as HTMLInputElement | null;
        if (el) {
            setInputValue(el, val);
            console.log(`✅ ${id} = ${val}`);
        } else {
            console.log(`⚠️ 未找到 ${id}`);
        }
        await sleep(150);
    }

    for (const id of ['bookingTerms', 'cancellationPolicy', 'privacyTerms']) {
        const cb = await waitForEl(`#${id}`) as HTMLInputElement | null;
        if (!cb) {
            console.log(`⚠️ 未找到 ${id}`);
            continue;
        }
        if (!cb.checked) {
            cb.click();
            await sleep(150);
            if (!cb.checked) {
                cb.checked = true;
                cb.dispatchEvent(new Event('change', { bubbles: true }));
                cb.dispatchEvent(new Event('input', { bubbles: true }));
            }
        }
        console.log(`☑️ ${id} = ${cb.checked}`);
    }

    // ========== promo code 流程 ==========
    const enterBtn = await waitForEl('[data-cy="enter-code-button"]') as HTMLElement | null;
    if (enterBtn) {
        console.log('🎟️ 点击 Enter promo');
        simulateRealClick(enterBtn);

        const codeInput = await waitForEl('#code') as HTMLInputElement | null;
        if (codeInput) {
            setInputValue(codeInput, INFO.promoCode);
            console.log(`✅ promo = ${INFO.promoCode}`);
            await sleep(400);

            const checkBtn = await waitForEl('[data-cy="code-check-button"]') as HTMLButtonElement | null;
            if (checkBtn) {
                if (checkBtn.hasAttribute('disabled') || checkBtn.getAttribute('aria-disabled') === 'true') {
                    await sleep(500);
                }
                console.log('✅ 点击 Check 应用 promo code');
                simulateRealClick(checkBtn);
                await sleep(1500); // 等校验完成、价格刷新、按钮标题切换
            } else {
                console.log('⚠️ 未找到 code-check-button');
            }
        } else {
            console.log('⚠️ 未出现 code 输入框');
        }
    } else {
        console.log('⚠️ 未找到 enter-code-button');
    }

    await sleep(500);

    // ========== 最终确认按钮：Confirm Order 或 Pay Now ==========
    const finalBtn = await waitForEl(
        '[data-cy="footer-button"][title="Confirm Order"], [data-cy="footer-button"][title="Pay Now"]',
        8000
    ) as HTMLButtonElement | null;

    if (finalBtn) {
        const title = finalBtn.getAttribute('title');
        console.log(`💳 点击 ${title}，脚本结束`);
        simulateRealClick(finalBtn);
        state = 'done';
    } else {
        console.log('⚠️ 未找到 Confirm Order / Pay Now 按钮');
    }
}

// ========== combobox ==========
async function selectCombobox(input: HTMLInputElement, value: string, matchText: string): Promise<boolean> {
    setInputValue(input, value);
    let opt = await waitFor(() => findOption(matchText), 2000);
    if (opt) { simulateRealClick(opt); await sleep(300); return true; }

    input.focus();
    (input as HTMLElement).click();
    opt = await waitFor(() => findOption(matchText), 2000);
    if (opt) { simulateRealClick(opt); await sleep(300); return true; }

    setInputValue(input, value);
    opt = await waitFor(() => findOption(matchText), 2000);
    if (opt) { simulateRealClick(opt); await sleep(300); return true; }

    return false;
}

function findOption(text: string): HTMLElement | null {
    const target = text.replace(/\s+/g, ' ').trim().toLowerCase();
    const opts = findAllDeep('[role="option"]');
    return opts.find(el => {
        if (el.offsetParent === null) return false;
        return (el.textContent || '').replace(/\s+/g, ' ').trim().toLowerCase().includes(target);
    }) || null;
}

// ========== 深度查找（document → shadowRoot → iframe） ==========
function findDeep(selector: string, root: Document | ShadowRoot = document, depth = 0): HTMLElement | null {
    if (depth > 3) return null;
    try {
        const direct = root.querySelector(selector) as HTMLElement | null;
        if (direct) return direct;
    } catch {}
    try {
        for (const node of Array.from(root.querySelectorAll('*'))) {
            if (node.shadowRoot) {
                const found = findDeep(selector, node.shadowRoot, depth + 1);
                if (found) return found;
            }
        }
        for (const iframe of Array.from(root.querySelectorAll('iframe'))) {
            try {
                const doc = (iframe as HTMLIFrameElement).contentDocument;
                if (doc) {
                    const found = findDeep(selector, doc, depth + 1);
                    if (found) return found;
                }
            } catch {}
        }
    } catch {}
    return null;
}

function findAllDeep(selector: string, root: Document | ShadowRoot = document, depth = 0): HTMLElement[] {
    if (depth > 3) return [];
    const results: HTMLElement[] = [];
    try {
        results.push(...Array.from(root.querySelectorAll(selector)) as HTMLElement[]);
    } catch {}
    try {
        for (const node of Array.from(root.querySelectorAll('*'))) {
            if (node.shadowRoot) {
                results.push(...findAllDeep(selector, node.shadowRoot, depth + 1));
            }
        }
        for (const iframe of Array.from(root.querySelectorAll('iframe'))) {
            try {
                const doc = (iframe as HTMLIFrameElement).contentDocument;
                if (doc) {
                    results.push(...findAllDeep(selector, doc, depth + 1));
                }
            } catch {}
        }
    } catch {}
    return results;
}

function findContinueButton(): HTMLElement | null {
    const btns = findAllDeep('[data-cy="footer-button"]');
    for (const btn of btns) {
        if (btn.getAttribute('title') !== 'Continue') continue;
        if (btn.hasAttribute('disabled')) continue;
        if (btn.getAttribute('aria-disabled') === 'true') continue;
        if (btn.getAttribute('aria-busy') === 'true') continue;
        const rect = btn.getBoundingClientRect();
        if (rect.width === 0 || rect.height === 0) continue;
        return btn;
    }
    return null;
}

// ========== 工具 ==========
function waitFor<T>(fn: () => T | null | undefined, timeout = 8000, interval = 300): Promise<T | null> {
    return new Promise(resolve => {
        const start = Date.now();
        const timer = setInterval(() => {
            const r = fn();
            if (r) { clearInterval(timer); resolve(r); }
            else if (Date.now() - start > timeout) { clearInterval(timer); resolve(null); }
        }, interval);
    });
}

function waitForEl(selector: string, timeout = 8000): Promise<HTMLElement | null> {
    return waitFor(() => (document.querySelector(selector) as HTMLElement | null) || findDeep(selector), timeout);
}

function simulateRealClick(el: Element) {
    isScriptClick = true;
    el.dispatchEvent(new MouseEvent('click', {
        bubbles: true,
        cancelable: true,
        view: window,
        composed: true, // 让事件能穿过 shadow boundary
    }));
    if ((el as HTMLElement).tagName === 'A') (el as HTMLAnchorElement).click();
    setTimeout(() => { isScriptClick = false; }, 100);
}

function setInputValue(input: HTMLInputElement, value: string) {
    input.focus();
    input.dispatchEvent(new Event('focus', { bubbles: true, composed: true }));
    const desc = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value');
    if (desc && desc.set) desc.set.call(input, value);
    else input.value = value;
    input.dispatchEvent(new Event('input', { bubbles: true, composed: true }));
    input.dispatchEvent(new Event('change', { bubbles: true, composed: true }));
    input.dispatchEvent(new Event('blur', { bubbles: true, composed: true }));
}