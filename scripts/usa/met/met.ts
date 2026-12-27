// ==========================================
// Met Auto Checkout
// 匹配 engage.metmuseum.org
// 首次输入数量 n(1-10)，只选 Today，邮箱本地自增
// 填完 Billing 后停止，captcha 和最终提交手动完成
// ==========================================

const EMAIL_PREFIX = 'auselessxinfeng+mmett';   // 可改成你习惯的前缀
const EMAIL_SUFFIX = '@proton.me';
const FIRST_NAME = 'James';
const LAST_NAME = 'Xu';
const ADDRESS1 = '623 James Street';
const CITY = 'New York';
const STATE_VALUE = '51';                  // New York
const ZIP_CODE = '10011';
const MET_ZIP = '10011';

const sleep = (ms: number) => new Promise<void>(r => setTimeout(r, ms));

type PageType = 'start' | 'amount' | 'payment' | 'guest' | 'billing' | null;

let running = false;

// ========== 入口 ==========
window.addEventListener('load', () => {
    setTimeout(boot, 1000);
});

function boot() {
    console.log('🚀 Met Auto Checkout 启动');
    const timer = setInterval(() => {
        if (running) return;
        const page = detectPage();
        if (!page) return;
        clearInterval(timer);
        running = true;
        handlePage(page).catch(err => {
            console.error('❌ 流程出错:', err);
            running = false;
        });
    }, 500);
}

async function handlePage(page: PageType) {
    switch (page) {
        case 'start': await runStartPage(); break;
        case 'amount': await runAmountPage(); break;
        case 'payment': await runPaymentPage(); break;
        case 'guest': await runGuestPage(); break;
        case 'billing': await runBillingPage(); break;
    }
}

// ========== 页面检测 ==========
function detectPage(): PageType {
    if (document.getElementById('BillingAddress.address1')) return 'billing';
    if (document.getElementById('MetMuseumGuestLoginRequest_Email')) return 'guest';
    if (document.querySelector('a.btn-primary[title="Payment"]') ||
        document.querySelector('a[href="/checkout/payments/"]')) return 'payment';
    if (document.getElementById('amountToPay')) return 'amount';
    if (document.getElementById('zip_tristate') || hasVenueButton()) return 'start';
    return null;
}

function hasVenueButton(): boolean {
    return Array.from(document.querySelectorAll('button, a, p, div, span, [role="button"]'))
        .some(el => el.textContent?.trim() === 'The Met Fifth Avenue' &&
            (el as HTMLElement).offsetParent !== null);
}

// ========== 起始页：场馆 → Today → 邮编 → 数量 → Next ==========
async function runStartPage() {
    const n = getOrPromptN();
    if (n === null) {
        console.log('⏹️ 未输入数量，脚本退出');
        return;
    }
    console.log(`🎯 本次购票数量: ${n}`);

    // 1. 选择 The Met Fifth Avenue
    const venue = await waitFor(() => {
        const els = Array.from(document.querySelectorAll('button, a, p, div, span, [role="button"]'));
        return els.find(el =>
            el.textContent?.trim() === 'The Met Fifth Avenue' &&
            (el as HTMLElement).offsetParent !== null
        ) as HTMLElement | null;
    });
    if (!venue) throw new Error('未找到 The Met Fifth Avenue 按钮');
    const venueClickable = venue.closest('button, a, [role="button"]') || venue;
    console.log('🏛️ 选择场馆: The Met Fifth Avenue');
    simulateRealClick(venueClickable);

    // 2. 选择 Today
    const todayLabel = await waitFor(() => {
        const labels = Array.from(document.querySelectorAll('label[for^="perf_"]'));
        return labels.find(l =>
            l.textContent?.includes('Today') &&
            (l as HTMLElement).offsetParent !== null
        ) as HTMLLabelElement | null;
    }, 15000);
    if (!todayLabel) throw new Error('未找到 Today 日期选项');
    console.log('📅 选择 Today');
    todayLabel.click();
    await sleep(300);
    const inputId = todayLabel.getAttribute('for');
    if (inputId) {
        const input = document.getElementById(inputId) as HTMLInputElement | null;
        if (input && !input.checked) input.click();
    }

    // 3. 填写邮编
    const zipInput = await waitFor(() =>
        document.getElementById('zip_tristate') as HTMLInputElement | null, 15000);
    if (!zipInput) throw new Error('未找到邮编输入框');
    console.log(`📮 填写邮编: ${MET_ZIP}`);
    setInputValue(zipInput, MET_ZIP);

    // 4. 等待 Pay What You Wish Adult 出现
    const adultRow = await waitFor(() => {
        const rows = Array.from(document.querySelectorAll('li.controls-stepper-row'));
        return rows.find(r =>
            r.textContent?.includes('Pay What You Wish Adult')
        ) as HTMLElement | null;
    }, 20000);
    if (!adultRow) throw new Error('未找到 Pay What You Wish Adult 票种行');

    // 5. 设置数量为 n
    console.log(`🔢 设置数量: ${n}`);
    const stepperInput = adultRow.querySelector<HTMLInputElement>('.stepper-input');
    const upBtn = adultRow.querySelector<HTMLButtonElement>('.stepper-btn-up');
    const downBtn = adultRow.querySelector<HTMLButtonElement>('.stepper-btn-down');

    let current = parseInt(stepperInput?.value || '0', 10) || 0;
    while (current < n && upBtn && !upBtn.disabled) {
        simulateRealClick(upBtn);
        await sleep(180);
        current++;
    }
    while (current > n && downBtn && !downBtn.disabled) {
        simulateRealClick(downBtn);
        await sleep(180);
        current--;
    }
    console.log(`✅ 当前数量: ${stepperInput?.value}`);

    // 6. 点击 Next
    const nextBtn = await waitFor(() => {
        const btns = Array.from(document.querySelectorAll('button.tix-continue-btn'));
        return btns.find(b =>
            b.textContent?.trim() === 'Next' &&
            b.id !== 'checkoutCTA' &&
            (b as HTMLElement).offsetParent !== null &&
            !(b as HTMLButtonElement).disabled
        ) as HTMLButtonElement | null;
    }, 10000);
    if (!nextBtn) throw new Error('未找到起始页 Next 按钮');
    console.log('➡️ 点击 Next');
    simulateRealClick(nextBtn);
}

// ========== 金额页：0.01 * n ==========
async function runAmountPage() {
    const n = parseInt(sessionStorage.getItem('met_n') || '1', 10) || 1;
    const amount = (n * 0.01).toFixed(2);
    console.log(`💰 填写金额: ${amount} (n=${n})`);

    const amountInput = await waitFor(() =>
        document.getElementById('amountToPay') as HTMLInputElement | null, 10000);
    if (!amountInput) throw new Error('未找到金额输入框');
    setInputValue(amountInput, amount);
    await sleep(400);

    const nextBtn = await waitFor(() => {
        const el = document.getElementById('checkoutCTA') as HTMLButtonElement | null;
        return el && !el.disabled ? el : null;
    }, 10000);
    if (!nextBtn) throw new Error('未找到 checkoutCTA 按钮');
    console.log('➡️ 点击 checkoutCTA');
    simulateRealClick(nextBtn);
}

// ========== Payment 页：只点 Next ==========
async function runPaymentPage() {
    console.log('💳 Payment 页面，点击 Next');
    const nextLink = await waitFor(() => {
        const links = Array.from(document.querySelectorAll('a.btn-primary'));
        return links.find(a =>
            a.textContent?.trim() === 'Next' &&
            (a as HTMLElement).offsetParent !== null
        ) as HTMLAnchorElement | null;
    }, 10000);
    if (!nextLink) throw new Error('未找到 Payment 页 Next 链接');
    simulateRealClick(nextLink);
}

// ========== Guest 页：邮箱 + James Xu ==========
async function runGuestPage() {
    console.log('👤 Guest 信息页');
    const emailInput = await waitFor(() =>
        document.getElementById('MetMuseumGuestLoginRequest_Email') as HTMLInputElement | null, 10000);
    const confirmInput = await waitFor(() =>
        document.getElementById('MetMuseumGuestLoginRequest_ConfirmEmail') as HTMLInputElement | null, 10000);
    const firstInput = await waitFor(() =>
        document.getElementById('MetMuseumGuestLoginRequest_FirstName') as HTMLInputElement | null, 10000);
    const lastInput = await waitFor(() =>
        document.getElementById('MetMuseumGuestLoginRequest_LastName') as HTMLInputElement | null, 10000);
    if (!emailInput || !confirmInput || !firstInput || !lastInput) {
        throw new Error('Guest 页字段未找到');
    }

    const email = getOrCreateGuestEmail();
    console.log(`📧 邮箱: ${email}`);
    setInputValue(emailInput, email);
    setInputValue(confirmInput, email);
    setInputValue(firstInput, FIRST_NAME);
    setInputValue(lastInput, LAST_NAME);
    await sleep(500);

    const submitBtn = await waitFor(() => {
        const btns = Array.from(document.querySelectorAll('button[type="submit"].btn-primary'));
        return btns.find(b =>
            b.textContent?.trim().includes('Continue as guest') &&
            (b as HTMLElement).offsetParent !== null
        ) as HTMLButtonElement | null;
    }, 10000);
    if (!submitBtn) throw new Error('未找到 Continue as guest 按钮');
    console.log('➡️ 点击 Continue as guest');
    simulateRealClick(submitBtn);
}

// ========== Billing 页：填地址后停止 ==========
async function runBillingPage() {
    console.log('🏠 Billing 地址页');
    const address1 = await waitFor(() =>
        document.getElementById('BillingAddress.address1') as HTMLInputElement | null, 10000);
    const city = await waitFor(() =>
        document.getElementById('BillingAddress.city') as HTMLInputElement | null, 10000);
    const state = await waitFor(() =>
        document.getElementById('BillingAddress.state') as HTMLSelectElement | null, 10000);
    const zip = await waitFor(() =>
        document.getElementById('BillingAddress.zipCode') as HTMLInputElement | null, 10000);
    if (!address1 || !city || !state || !zip) throw new Error('Billing 页字段未找到');

    setInputValue(address1, ADDRESS1);
    setInputValue(city, CITY);
    state.value = STATE_VALUE;
    state.dispatchEvent(new Event('input', { bubbles: true }));
    state.dispatchEvent(new Event('change', { bubbles: true }));
    setInputValue(zip, ZIP_CODE);

    sessionStorage.setItem('met_flow_active', 'false');
    console.log('✅ Billing 信息已填写，请手动完成 captcha 和 checkout');
}

// ========== 数量输入 ==========
function getOrPromptN(): number | null {
    if (sessionStorage.getItem('met_flow_active') === 'true') {
        const saved = sessionStorage.getItem('met_n');
        if (saved) {
            const n = parseInt(saved, 10);
            if (n >= 1 && n <= 10) return n;
        }
    }
    const input = window.prompt('请输入购票数量 (1-10)：', '1');
    if (input === null) return null;
    const n = Math.max(1, Math.min(10, parseInt(input.trim(), 10) || 1));
    sessionStorage.setItem('met_n', String(n));
    sessionStorage.setItem('met_flow_active', 'true');
    sessionStorage.removeItem('met_guest_email');
    return n;
}

// ========== 邮箱本地自增 ==========
function getOrCreateGuestEmail(): string {
    const cached = sessionStorage.getItem('met_guest_email');
    if (cached) return cached;
    let counter = parseInt(localStorage.getItem('met_emailCounter') || '1', 10);
    if (!Number.isFinite(counter) || counter < 1) counter = 1;
    const email = `${EMAIL_PREFIX}${counter}${EMAIL_SUFFIX}`;
    localStorage.setItem('met_emailCounter', String(counter + 1));
    sessionStorage.setItem('met_guest_email', email);
    return email;
}

// ========== 通用工具 ==========
function waitFor<T>(
    fn: () => T | null | undefined,
    timeout = 15000,
    interval = 250
): Promise<T | null> {
    return new Promise(resolve => {
        const start = Date.now();
        const timer = setInterval(() => {
            const result = fn();
            if (result) {
                clearInterval(timer);
                resolve(result);
            } else if (Date.now() - start > timeout) {
                clearInterval(timer);
                resolve(null);
            }
        }, interval);
    });
}

function simulateRealClick(el: Element) {
    el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, view: window }));
    if ((el as HTMLElement).tagName === 'A') {
        (el as HTMLAnchorElement).click();
    }
}

function setInputValue(input: HTMLInputElement, value: string) {
    input.focus();
    input.dispatchEvent(new Event('focus', { bubbles: true }));
    const desc = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value');
    if (desc && desc.set) desc.set.call(input, value);
    else input.value = value;
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.dispatchEvent(new Event('change', { bubbles: true }));
    input.dispatchEvent(new Event('blur', { bubbles: true }));
}