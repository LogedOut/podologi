'use strict';

document.addEventListener('DOMContentLoaded', function() {
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    // Секции всегда доступны, наблюдатель лишь включает анимацию.
    if (!reducedMotion && typeof window.IntersectionObserver === 'function') {
        const reveal = new IntersectionObserver(entries => {
            for (const entry of entries) {
                if (!entry.isIntersecting) continue;
                entry.target.classList.add('revealed');
                reveal.unobserve(entry.target);
            }
        }, { rootMargin: '0px 0px 50px' });
        document.querySelectorAll('.block:not(.main-block)').forEach(el => reveal.observe(el));
    }

    // Клавиатура смартфона может занимать часть видимой области.
    const viewport = window.visualViewport;
    const sheet = document.getElementById('callbackModal');
    if (sheet && viewport) {
        const resizeSheet = () => {
            sheet.style.height = viewport.height + 'px';
            sheet.style.top = viewport.offsetTop + 'px';
        };
        viewport.addEventListener('resize', resizeSheet);
        viewport.addEventListener('scroll', resizeSheet);
        resizeSheet();
    }

    // === 3. КНОПКА "НАВЕРХ" С ПЛАВНЫМ СКРОЛЛОМ ===
    let backToTopBtn = document.querySelector('.back-to-top');
    if (!backToTopBtn) {
        backToTopBtn = document.createElement('button');
        backToTopBtn.className = 'back-to-top';
        backToTopBtn.innerHTML = '<i class="fas fa-chevron-up"></i>';
        backToTopBtn.setAttribute('aria-label', 'Наверх страницы');
        document.body.appendChild(backToTopBtn);
    }

    window.addEventListener('scroll', () => {
        if (window.scrollY > 400) {
            backToTopBtn.classList.add('visible');
        } else {
            backToTopBtn.classList.remove('visible');
        }
    }, { passive: true });

    backToTopBtn.addEventListener('click', () => {
        window.scrollTo({
            top: 0,
            behavior: reducedMotion ? 'auto' : 'smooth'
        });
    });

    // === 4. МАСКА ДЛЯ ПОЛЯ ТЕЛЕФОНА ===
    const phoneInput = document.getElementById('phone');
    // Форматируем только полный номер, не мешая удалению и правке в середине.
    function callbackPhone(raw) {
        const value = raw.trim();
        if (!/^\+?[\d()\s-]+$/.test(value)) return '';
        let n = value.replace(/\D/g, '');
        if (value.startsWith('+') && !/^7\d{10}$/.test(n)) return '';
        if (/^[78]\d{10}$/.test(n)) n = n.slice(1);
        return /^\d{10}$/.test(n) ? n.replace(/^(\d{3})(\d{3})(\d{2})(\d{2})$/, '+7 ($1) $2-$3-$4') : '';
    }
    phoneInput?.addEventListener('input', () => clearFieldError('phone'));
    phoneInput?.addEventListener('blur', () => {
        const value = callbackPhone(phoneInput.value);
        if (value) phoneInput.value = value;
    });

    // === 5. Поиск: сначала прайс, затем описания. Исходная разметка не меняется. ===
    const searchForm = document.querySelector('form.search-container');
    if (searchForm) {
        const input = searchForm.querySelector('.search-input');
        const panel = searchForm.querySelector('#service-results');
        const status = panel.querySelector('[role="status"]');
        const list = panel.querySelector('.service-matches');
        const clean = s => s.trim().replace(/\s+/g, ' ');
        const norm = s => clean(s).toLowerCase().replace(/ё/g, 'е').replace(/(\d) (?=\d)/g, '$1');
        const entries = [
            ...document.querySelectorAll('.price-list .price-item'),
            ...document.querySelectorAll('.services-list li, .block-description')
        ].map(node => ({
            node,
            key: norm(node.textContent),
            name: clean((node.querySelector('.service-name') || node).textContent),
            price: node.querySelector('.price-amount')?.textContent.trim()
        }));
        function closeResults() {
            panel.hidden = true;
            status.textContent = '';
            list.replaceChildren();
        }
        function showResults() {
            const query = norm(input.value);
            if (!query) return closeResults();
            const words = query.split(' ');
            const hits = entries.filter(row => words.every(w => row.key.includes(w)));
            list.replaceChildren();
            hits.forEach(row => {
                const button = document.createElement('button');
                button.type = 'button';
                button.textContent = row.name;
                if (row.price) {
                    const price = document.createElement('strong');
                    price.textContent = row.price;
                    button.append(' ', price);
                }
                button.addEventListener('click', () => {
                    closeResults();
                    const target = row.node;
                    target.tabIndex = -1;
                    target.focus({preventScroll: true});
                    target.scrollIntoView({block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth'});
                });
                list.append(button);
            });
            panel.hidden = false;
            panel.scrollTop = 0;
            status.textContent = hits.length ? 'Найдено: ' + hits.length :
                'Ничего не найдено. Попробуйте «педикюр» или «осмотр».';
        }
        input.addEventListener('input', showResults);
        input.addEventListener('focus', showResults);
        searchForm.addEventListener('submit', event => {
            event.preventDefault();
            showResults();
            if (list.firstElementChild) list.firstElementChild.focus();
            else input.focus();
        });
        searchForm.addEventListener('keydown', event => {
            if (event.key === 'Escape') {
                event.preventDefault();
                input.value = '';
                closeResults();
                input.focus();
            } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
                const down = event.key === 'ArrowDown';
                const next = list.contains(event.target) ?
                    (down ? event.target.nextElementSibling : event.target.previousElementSibling || input) :
                    (down ? list.firstElementChild : list.lastElementChild);
                if (next) { event.preventDefault(); next.focus(); }
            }
        });
        function dismiss(event) {
            if (!panel.hidden && !searchForm.contains(event.target)) closeResults();
        }
        document.addEventListener('pointerdown', dismiss);
        document.addEventListener('focusin', dismiss);
    }

    // === 6. МОДАЛЬНОЕ ОКНО ОБРАТНОГО ЗВОНКА (A11Y: TRAP-FOCUS & RESTORE-FOCUS) ===
    const modal = document.getElementById('callbackModal');
    const callbackButtons = document.querySelectorAll('.callback-button');
    const callbackForm = document.getElementById('callbackForm');
    const modalCloseBtn = document.getElementById('modalCloseBtn');
    const successCloseBtn = document.getElementById('successCloseBtn');
    const modalSuccessState = document.getElementById('modalSuccessState');
    let modalTriggerElement = null;
    let callbackSession = 0;
    let sendingCallback = false;
    let savedOverflow = '';

    function getFocusableElements(container) {
        if (!container) return [];
        return Array.from(container.querySelectorAll(
            'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
        )).filter(el => el.tabIndex >= 0 && el.getClientRects().length && getComputedStyle(el).visibility === 'visible');
    }

    const openModal = (trigger = null) => {
        if (!modal || modal.classList.contains('active')) return;
        savedOverflow = document.body.style.overflow;
        modalTriggerElement = trigger || document.activeElement;
        clearFormErrors();
        if (modalSuccessState) modalSuccessState.style.display = 'none';
        if (callbackForm) {
            callbackForm.style.display = 'flex';
            callbackForm.reset();
            if (privacyConsent) privacyConsent.checked = false;
        }
        modal.classList.add('active');
        document.body.style.overflow = 'hidden'; // Блокируем прокрутку страницы под модалкой

        const nameInput = document.getElementById('name');
        if (nameInput) {
            nameInput.focus();
        }
    };

    const closeModal = (restoreFocus = true) => {
        modal.classList.remove('active');
        callbackSession++;
        if (sendingCallback) nameInput.readOnly = phoneInput.readOnly = privacyConsent.disabled = false;
        document.body.style.overflow = savedOverflow;
        clearFormErrors();
        if (restoreFocus && modalTriggerElement && typeof modalTriggerElement.focus === 'function') {
            modalTriggerElement.focus();
        }
        modalTriggerElement = null;
    };

    callbackButtons.forEach(button => {
        button.addEventListener('click', (e) => openModal(e.currentTarget));
    });

    if (modalCloseBtn) modalCloseBtn.addEventListener('click', () => closeModal(true));
    if (successCloseBtn) successCloseBtn.addEventListener('click', () => closeModal(true));

    modal?.addEventListener('click', (e) => {
        if (e.target === modal) closeModal(true);
    });

    // Клавиатурная навигация: Escape и Trap-Focus (фокус не покидает окно)
    document.addEventListener('keydown', (e) => {
        if (!modal || !modal.classList.contains('active')) return;

        if (e.key === 'Escape') {
            closeModal(true);
            return;
        }

        if (e.key === 'Tab') {
            const focusable = getFocusableElements(modal);
            if (!focusable.length) {
                e.preventDefault();
                return;
            }
            const first = focusable[0];
            const last = focusable[focusable.length - 1];

            if (!focusable.includes(document.activeElement)) {
                e.preventDefault();
                (e.shiftKey ? last : first).focus();
            } else if (e.shiftKey && document.activeElement === first) {
                e.preventDefault();
                last.focus();
            } else if (!e.shiftKey && document.activeElement === last) {
                e.preventDefault();
                first.focus();
            }
        }
    });

    // === 7. УМНАЯ ВАЛИДАЦИЯ И БЕЗОПАСНАЯ ОТПРАВКА ЧЕРЕЗ WORKER ===
    const nameInput = document.getElementById('name');
    const privacyConsent = document.getElementById('privacyConsent');
    const formStatus = document.getElementById('formStatus');

    function setFieldError(fieldId, errorMsg) {
        const errorEl = document.getElementById(fieldId + 'Error');
        const groupEl = document.getElementById(fieldId + 'Group');
        const inputEl = fieldId === 'consent' ? privacyConsent : document.getElementById(fieldId);

        if (errorEl) {
            errorEl.textContent = errorMsg;
            if (errorMsg) {
                errorEl.classList.add('visible');
            } else {
                errorEl.classList.remove('visible');
            }
        }
        if (groupEl) {
            if (errorMsg) {
                groupEl.classList.add('has-error');
            } else {
                groupEl.classList.remove('has-error');
            }
        }
        if (inputEl) {
            inputEl.setAttribute('aria-invalid', errorMsg ? 'true' : 'false');
        }
    }

    function clearFieldError(fieldId) {
        setFieldError(fieldId, '');
    }

    function clearFormErrors() {
        clearFieldError('name');
        clearFieldError('phone');
        clearFieldError('consent');
        if (formStatus) {
            formStatus.textContent = '';
            formStatus.style.display = 'none';
            formStatus.className = 'form-status-alert';
        }
    }

    if (nameInput) {
        nameInput.addEventListener('input', () => clearFieldError('name'));
    }
    if (privacyConsent) {
        privacyConsent.addEventListener('change', () => clearFieldError('consent'));
    }

    let lastSendTime = 0;

    if (callbackForm) {
        callbackForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            if (sendingCallback || !modal?.classList.contains('active') || callbackForm.style.display === 'none') return;
            const session = callbackSession;
            clearFormErrors();

            const name = (nameInput ? nameInput.value : '').trim();
            const phone = callbackPhone(phoneInput?.value || '');
            const isConsentChecked = privacyConsent ? privacyConsent.checked : false;

            let hasError = false;
            let firstInvalidEl = null;

            if ((name.match(/\p{L}/gu) || []).length < 2 || !/^\p{L}[\p{L}\p{M}]*(?:[ '’‐‑-]+\p{L}[\p{L}\p{M}]*)*$/u.test(name)) {
                setFieldError('name', 'Введите имя: минимум две буквы, без цифр и спецсимволов.');
                hasError = true;
                if (!firstInvalidEl) firstInvalidEl = nameInput;
            }

            const phonePattern = /^\+7 \(\d{3}\) \d{3}-\d{2}-\d{2}$/;
            if (!phonePattern.test(phone)) {
                setFieldError('phone', 'Введите номер телефона полностью: +7 (XXX) XXX-XX-XX');
                hasError = true;
                if (!firstInvalidEl) firstInvalidEl = phoneInput;
            }

            if (!isConsentChecked) {
                setFieldError('consent', 'Для отправки заявки необходимо согласие на обработку персональных данных (152-ФЗ)');
                hasError = true;
                if (!firstInvalidEl) firstInvalidEl = privacyConsent;
            }

            if (hasError) {
                if (firstInvalidEl && typeof firstInvalidEl.focus === 'function') {
                    firstInvalidEl.focus();
                }
                return;
            }

            // Защита от частых повторных нажатий (rate-limit 15 сек)
            const now = Date.now();
            if (now - lastSendTime < 15000) {
                if (formStatus) {
                    formStatus.textContent = 'Вы уже отправили заявку. Пожалуйста, подождите несколько секунд перед повторной отправкой.';
                    formStatus.style.display = 'block';
                }
                return;
            }

            const workerUrl = callbackForm.dataset.workerUrl || 'https://kasp.podolog-presnya.workers.dev';
            const submitButton = document.getElementById('callbackSubmitBtn') || callbackForm.querySelector('.submit-button');
            const originalBtnHtml = submitButton.innerHTML;

            sendingCallback = true;
            nameInput.readOnly = phoneInput.readOnly = privacyConsent.disabled = true;
            submitButton.disabled = true;
            submitButton.setAttribute('aria-busy', 'true');
            submitButton.innerHTML = '<span>Отправка...</span> <i class="fas fa-spinner fa-spin"></i>';

            // AbortController с таймаутом 15 секунд (сеть не зависнет намертво)
            const controller = new AbortController();
            const timeoutId = window.setTimeout(() => controller.abort(), 15000);

            try {
                const response = await fetch(workerUrl, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                    },
                    body: JSON.stringify({ name, phone }),
                    signal: controller.signal
                });

                const result = await response.json().catch(() => ({}));

                if (response.ok && result.success) {
                    lastSendTime = Date.now();
                    if (session !== callbackSession) return;
                    callbackForm.reset();
                    // Показываем красивый экран успеха
                    if (modalSuccessState) {
                        callbackForm.style.display = 'none';
                        modalSuccessState.style.display = 'block';
                        if (successCloseBtn) {
                            successCloseBtn.focus();
                        }
                    } else {
                        closeModal(true);
                    }
                } else {
                    throw new Error(result.error || 'Server error');
                }
            } catch (error) {
                if (session !== callbackSession) return;
                if (formStatus) {
                    if (error.name === 'AbortError') {
                        formStatus.textContent = 'Превышено время ожидания ответа (15 сек). Проверьте интернет или позвоните нам: +7 (977) 807-94-09';
                    } else {
                        formStatus.textContent = 'Не удалось отправить заявку. Пожалуйста, позвоните нам напрямую: +7 (977) 807-94-09';
                    }
                    formStatus.style.display = 'block';
                }
            } finally {
                window.clearTimeout(timeoutId);
                sendingCallback = false;
                nameInput.readOnly = phoneInput.readOnly = privacyConsent.disabled = false;
                submitButton.disabled = false;
                submitButton.removeAttribute('aria-busy');
                submitButton.innerHTML = originalBtnHtml;
            }
        });
    }

    // === 8. ЛАЙТБОКС ДЛЯ ФОТОГРАФИЙ ДО/ПОСЛЕ ===
    const imageModal = document.getElementById('imageModal');
    const modalImage = document.getElementById('modalImage');
    const lightboxCloseBtn = document.getElementById('lightboxCloseBtn');
    let lastImageTrigger = null;

    function openLightbox(src, alt, trigger) {
        if (!imageModal || !modalImage) return;
        lastImageTrigger = trigger;
        modalImage.src = src;
        modalImage.alt = alt || 'Фото работы подолога';
        imageModal.classList.add('active');
        document.body.style.overflow = 'hidden';
        if (lightboxCloseBtn) {
            imageModal.setAttribute('aria-label', modalImage.alt);
            lightboxCloseBtn.focus({preventScroll:true});
        }
    }

    function closeLightbox() {
        if (!imageModal) return;
        imageModal.classList.remove('active');
        document.body.style.overflow = '';
        if (modalImage) modalImage.removeAttribute('src');
        if (lastImageTrigger && typeof lastImageTrigger.focus === 'function') {
            lastImageTrigger.focus();
        }
        lastImageTrigger = null;
    }

    // Привязываем клики как к .portfolio-item, так и к .portfolio-image
    const portfolioItems = document.querySelectorAll('.portfolio-item');
    portfolioItems.forEach(item => {
        item.setAttribute('tabindex', '0');
        item.setAttribute('role', 'button');
        item.setAttribute('aria-haspopup','dialog');
        item.setAttribute('aria-controls','imageModal');
        const img = item.querySelector('img');
        const altText = img ? img.alt : 'Пример работы подолога';
        item.setAttribute('aria-label', 'Увеличить фото: ' + altText);

        item.addEventListener('click', function(e) {
            const currentImg = this.querySelector('img') || e.target;
            if (currentImg && currentImg.src) {
                openLightbox(currentImg.src, currentImg.alt, this);
            }
        });

        item.addEventListener('keydown', function(e) {
            if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                const currentImg = this.querySelector('img');
                if (currentImg && currentImg.src) {
                    openLightbox(currentImg.src, currentImg.alt, this);
                }
            }
        });
    });

    if (lightboxCloseBtn) {
        lightboxCloseBtn.addEventListener('click', closeLightbox);
    }

    if (imageModal) {
        imageModal.addEventListener('click', function(e) {
            if (e.target === imageModal || e.target === imageModal.querySelector('.lightbox-content-wrap')) {
                closeLightbox();
            }
        });
    }

    document.addEventListener('keydown', function(e) {
        if (!imageModal?.classList.contains('active')) return;
        if (e.key === 'Tab') {
            e.preventDefault();
            lightboxCloseBtn?.focus({preventScroll:true});
        } else if (e.key === 'Escape') {
            e.preventDefault();
            closeLightbox();
        }
    });

});
