// ==========================================
// AMNH Auto Checkout — Robust Manual Multi-day Edition
// 每次回到起始页输入当天张数 1-10
// 金额 = 0.01 * n
// 邮箱本地自增
// 购物车不自动点，手动点 Get Tickets 继续下一天
// 日期自动跳过已选日期
// ==========================================

const BASE_CONFIG = {
    zipCode: '10011',
    emailPrefix: 'auselessxinfeng+aammnh',
    emailSuffix: '@proton.me',
    firstName: 'James',
    lastName: 'Xu',
    address1: '623 james street',
    city: 'New York',
    stateValue: '51',
    zipCodeNew: '10011',
};

interface AppConfig {
    n: number;
    qty: string;
    price: string;
    zipCode: string;
    emailPrefix: string;
    emailSuffix: string;
    firstName: string;
    lastName: string;
    address1: string;
    city: string;
    stateValue: string;
    zipCodeNew: string;
}

const STORAGE = {
    completed: 'myScript_completed',
    emailCounter: 'myScript_emailCounter',
    submittingEmail: 'myScript_submittingEmail',
    clickedDates: 'myScript_clickedDates',
};

function buildConfig(n: number): AppConfig {
    return { n, qty: String(n), price: (0.01 * n).toFixed(2), ...BASE_CONFIG };
}

function getClickedDates(): string[] {
    try { return JSON.parse(sessionStorage.getItem(STORAGE.clickedDates) || '[]'); }
    catch { return []; }
}

function saveClickedDates(dates: string[]) {
    sessionStorage.setItem(STORAGE.clickedDates, JSON.stringify(dates));
}

function promptN(): number | null {
    const saved = localStorage.getItem('amnh_config_n') || '1';
    const input = window.prompt('请输入当天购票张数 (1-10)：', saved);
    if (input === null) return null;
    const n = Math.max(1, Math.min(10, parseInt(input.trim(), 10) || 1));
    localStorage.setItem('amnh_config_n', String(n));
    return n;
}

window.addEventListener('load', () => {
    if (sessionStorage.getItem(STORAGE.completed) === 'true') {
        console.log('✅ 流程已完成，脚本停止运行。');
        return;
    }
    const CONFIG = buildConfig(1);
    if (!localStorage.getItem(STORAGE.emailCounter)) localStorage.setItem(STORAGE.emailCounter, '1');
    console.log('='.repeat(60));
    console.log('✅ AMNH 脚本已启动');
    console.log('='.repeat(60));
    startMainScript(CONFIG);
});

function startMainScript(CONFIG: AppConfig) {
    let clickedDates: string[] = getClickedDates();
    let emailCounter = parseInt(localStorage.getItem(STORAGE.emailCounter) || '1', 10);
    if (!Number.isFinite(emailCounter) || emailCounter < 1) emailCounter = 1;

    sessionStorage.removeItem(STORAGE.submittingEmail);
    setTimeout(autoDetectStep, 1200);

    function autoDetectStep() {
        console.log('🕵️ 侦测页面状态...');
        const startTime = Date.now();
        const timer = setInterval(() => {
            const submitBtn = document.querySelector('button[type="submit"]#ace-checkout');
            const paywCheckbox = document.querySelector('#check_PAYW');
            const zipInput = document.querySelector('#zip_tristate');
            const dateBtn = document.querySelector('button.rdp-day:not([disabled])');
            const guestBtn = findButtonByText('Continue as Guest');

            if (document.querySelector('#firstname-new') || submitBtn) {
                clearInterval(timer); console.log('📍 [状态 E] 填写地址并提交'); handleBillingAddressPage();
            } else if (paywCheckbox || zipInput) {
                clearInterval(timer); console.log('📍 [状态 A] 起始表单'); handleStartPage();
            } else if (guestBtn) {
                clearInterval(timer); console.log('📍 [状态 D] 访客登录'); handleGuestLogin();
            } else if (dateBtn && !zipInput && !paywCheckbox) {
                clearInterval(timer); console.log('📍 [状态 B] 选择日期'); handleDateSelection();
            } else if (findButtonByText('CHECKOUT') || findButtonByText('Get Tickets')) {
                clearInterval(timer); console.log('📍 [状态 C] 购物车'); handleCheckoutOrLoop();
            } else if (Date.now() - startTime > 15000) {
                clearInterval(timer); console.log('⏰ 侦测超时');
            }
        }, 600);
    }

    function handleStartPage() {
        const n = promptN();
        if (n === null) { console.log('⏹️ 未输入张数，脚本停止。'); return; }
        CONFIG.n = n; CONFIG.qty = String(n); CONFIG.price = (0.01 * n).toFixed(2);
        console.log(`🔢 本天张数: ${CONFIG.qty}`);
        console.log(`💰 本天金额: ${CONFIG.price}`);
        executeZipFlow();
    }

    function handleBillingAddressPage() {
        const timer = setInterval(() => {
            const firstname = document.querySelector<HTMLInputElement>('#firstname-new');
            const lastname = document.querySelector<HTMLInputElement>('#lastname-new');
            const address1 = document.querySelector<HTMLInputElement>('#address1-new');
            const city = document.querySelector<HTMLInputElement>('#city-new');
            const state = document.querySelector<HTMLSelectElement>('#State');
            const zipCode = document.querySelector<HTMLInputElement>('#zipCode-new');
            const optIn = document.querySelector<HTMLInputElement>('#OptInNewsletter');
            const submitBtn = document.querySelector<HTMLButtonElement>('button[type="submit"]#ace-checkout');
            if (firstname && lastname && address1 && city && state && zipCode) {
                clearInterval(timer);
                console.log('📝 填写收货信息...');
                setInputValue(firstname, CONFIG.firstName);
                setInputValue(lastname, CONFIG.lastName);
                setInputValue(address1, CONFIG.address1);
                setInputValue(city, CONFIG.city);
                state.value = CONFIG.stateValue;
                state.dispatchEvent(new Event('change', { bubbles: true }));
                setInputValue(zipCode, CONFIG.zipCodeNew);
                if (optIn && optIn.checked) {
                    optIn.checked = false;
                    optIn.dispatchEvent(new Event('change', { bubbles: true }));
                }
                setTimeout(() => {
                    if (submitBtn) {
                        console.log('🚀 提交！全流程完成 ✅');
                        sessionStorage.setItem(STORAGE.completed, 'true');
                        sessionStorage.removeItem(STORAGE.clickedDates);
                        simulateRealClick(submitBtn);
                    }
                }, 800);
            }
        }, 400);
    }

    function handleCheckoutOrLoop() {
        console.log('🛒 购物车页面：');
        console.log('   - 手动点 CHECKOUT：继续自动填 Guest / Billing');
        console.log('   - 手动点 Get Tickets：回起始页重新选下一天，并重新输入张数');
        const watcher = setInterval(() => {
            const startPage = document.querySelector('#check_PAYW') || document.querySelector('#zip_tristate');
            const guestPage = findButtonByText('Continue as Guest');
            const billingPage = document.querySelector('#firstname-new');
            if (startPage || guestPage || billingPage) {
                clearInterval(watcher);
                console.log('🔁 检测到页面变化，重新侦测状态');
                autoDetectStep();
            }
        }, 1000);
    }

    function executeZipFlow() {
        const checkbox = document.querySelector<HTMLInputElement>('#check_PAYW');
        if (checkbox && !checkbox.checked) checkbox.click();
        setTimeout(() => {
            const zipInput = document.querySelector<HTMLInputElement>('#zip_tristate');
            if (zipInput) {
                console.log(`📮 填写邮编: ${CONFIG.zipCode}`);
                setInputValue(zipInput, CONFIG.zipCode);
                waitForElementAndClick('label[for="choosePayw"]', 10000);
            }
        }, 800);
    }

    function waitForElementAndClick(selector: string, timeout: number) {
        const startTime = Date.now();
        const timer = setInterval(() => {
            const el = document.querySelector(selector);
            if (el) {
                clearInterval(timer);
                setTimeout(() => {
                    const input = document.querySelector<HTMLInputElement>('#choosePayw');
                    console.log(`🔍 点击前 #choosePayw: ${!!input}, checked=${input?.checked}`);
                    if (input) {
                        simulateRealClick(input);
                        if (!input.checked) {
                            try { (input as HTMLElement).click(); } catch {}
                        }
                        if (!input.checked) {
                            input.checked = true;
                            input.dispatchEvent(new Event('change', { bubbles: true }));
                            input.dispatchEvent(new Event('input', { bubbles: true }));
                        }
                        console.log(`🔍 点击后 #choosePayw checked=${input.checked}`);
                    }
                    simulateRealClick(el);
                    setTimeout(handlePayWhatAndConfirm, 600);
                }, 300);
            } else if (Date.now() - startTime > timeout) {
                clearInterval(timer); console.log(`⏰ 等待 ${selector} 超时`);
            }
        }, 300);
    }

    // ========== 三级兜底：pwyw-radio → confirm-button → 数量输入框 ==========
    function handlePayWhatAndConfirm() {
        console.log('💵 等待下一步 (#pwyw-radio / #confirm-button / 数量输入框)...');
        let attempts = 0;

        const timer = setInterval(() => {
            attempts++;
            const sec = (attempts * 0.3).toFixed(1);

            // 1) #pwyw-radio
            const radio = document.querySelector<HTMLInputElement>('#pwyw-radio');
            if (radio) {
                clearInterval(timer);
                console.log(`✅ 找到 #pwyw-radio (${sec}s)`);
                simulateRealClick(radio);
                waitForConfirmButton();
                return;
            }

            // 2) #confirm-button
            const confirmBtn = document.querySelector<HTMLButtonElement>('#confirm-button');
            if (confirmBtn && !confirmBtn.disabled) {
                clearInterval(timer);
                console.log(`✅ 找到 #confirm-button (${sec}s)`);
                simulateRealClick(confirmBtn);
                setTimeout(handleQtyInput, 1000);
                return;
            }

            // 3) 数量输入框直接出现 (至少等 1.5s 后再判定，避免页面切换瞬间误触)
            if (attempts > 5) {
                const qtyInput =
                    document.querySelector('#qtyInput-585') ||
                    document.querySelector('input.stepper-input');
                if (qtyInput) {
                    clearInterval(timer);
                    console.log(`✅ 直接发现数量输入框 (${sec}s)，跳过 confirm 步骤`);
                    handleQtyInput();
                    return;
                }
            }

            // 4) 诊断
            if (attempts % 20 === 0) {
                console.log(`📊 诊断 (${sec}s): radio=${!!radio}, confirm=${!!confirmBtn}, 数量框=${!!document.querySelector('#qtyInput-585') || !!document.querySelector('input.stepper-input')}`);
            }
        }, 300);
    }

    function waitForConfirmButton() {
        const timer = setInterval(() => {
            const btn = document.querySelector<HTMLButtonElement>('#confirm-button');
            if (btn && !btn.disabled) {
                clearInterval(timer);
                setTimeout(() => {
                    simulateRealClick(btn);
                    setTimeout(handleQtyInput, 1000);
                }, 300);
            }
        }, 300);
    }

    function handleQtyInput() {
        const timer = setInterval(() => {
            const qtyInput = (document.querySelector('#qtyInput-585') || document.querySelector('input.stepper-input')) as HTMLInputElement | null;
            if (qtyInput) {
                clearInterval(timer);
                console.log(`🔢 设置张数: ${CONFIG.qty} (当前: ${qtyInput.value})`);
                setInputValue(qtyInput, CONFIG.qty);
                setTimeout(() => clickGenericContinueButton(handleDateSelection, 'Continue'), 800);
            }
        }, 300);
    }

    function handleDateSelection() {
        console.log('📅 选择日期...');
        const timer = setInterval(() => {
            const days = Array.from(document.querySelectorAll('button.rdp-day:not([disabled]):not(.rdp-day_outside)'));
            if (days.length > 0) {
                let target = days.find(btn => !clickedDates.includes(btn.textContent?.trim() || ''));
                if (!target) {
                    const nextMonth = document.querySelector('button[name="next-month"]') || document.querySelector('.rdp-nav_button_next');
                    if (nextMonth && !(nextMonth as HTMLButtonElement).disabled) {
                        simulateRealClick(nextMonth);
                        return;
                    }
                    target = days[0];
                }
                clearInterval(timer);
                const dayText = target.textContent?.trim() || '';
                console.log(`👉 选中: ${dayText}`);
                clickedDates.push(dayText);
                saveClickedDates(clickedDates);
                simulateRealClick(target);
                setTimeout(() => clickGenericContinueButton(handlePriceInput, 'Continue'), 1000);
            }
        }, 500);
    }

    function handlePriceInput() {
        const timer = setInterval(() => {
            const priceInput = document.querySelector<HTMLInputElement>('#selectYourPriceInput');
            if (priceInput) {
                clearInterval(timer);
                console.log(`💰 填写金额: ${CONFIG.price}`);
                setInputValue(priceInput, CONFIG.price);
                setTimeout(() => clickGenericContinueButton(handleCheckoutOrLoop, 'Continue'), 800);
            }
        }, 300);
    }

    function handleGuestLogin() {
        if (sessionStorage.getItem(STORAGE.submittingEmail) === 'true') return;
        const timer = setInterval(() => {
            const guestBtn = findButtonByText('Continue as Guest');
            if (guestBtn) {
                const form = guestBtn.closest('form') || guestBtn.closest('div');
                const emailInput = Array.from(
                    (form || document).querySelectorAll('input[type="email"], input[name*="Email"], #GuestLoginRequest_Email')
                ).find(el => (el as HTMLElement).offsetParent !== null) as HTMLInputElement | undefined;
                if (emailInput) {
                    clearInterval(timer);
                    const email = `${CONFIG.emailPrefix}${emailCounter}${CONFIG.emailSuffix}`;
                    console.log(`📧 填入邮箱: ${email}`);
                    sessionStorage.setItem(STORAGE.submittingEmail, 'true');
                    setInputValue(emailInput, email);
                    emailCounter++;
                    localStorage.setItem(STORAGE.emailCounter, String(emailCounter));
                    setTimeout(() => {
                        sessionStorage.setItem(STORAGE.submittingEmail, 'false');
                        simulateRealClick(guestBtn);
                    }, 1200);
                }
            }
        }, 500);
    }

    function clickGenericContinueButton(next: () => void, name: string) {
        const btn = Array.from(document.querySelectorAll('button.btn.btn-full-width'))
            .find(b => b.textContent?.trim().includes('Continue') && (b as HTMLElement).offsetParent !== null);
        if (btn) {
            console.log(`✅ 点击 ${name}`);
            simulateRealClick(btn);
            if (next) setTimeout(next, 1200);
        } else {
            console.log(`⚠️ 未找到 ${name} 按钮`);
        }
    }

    function findButtonByText(text: string) {
        return Array.from(document.querySelectorAll('a, button, input[type="submit"]'))
            .find(el => el.textContent?.trim().includes(text) && (el as HTMLElement).offsetParent !== null);
    }

    function simulateRealClick(el: Element) {
        el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, view: window }));
        if ((el as HTMLElement).tagName === 'A') (el as HTMLAnchorElement).click();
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
}