(() => {
    'use strict';
    const layer = document.querySelector('.winter-snow');
    const toggle = document.querySelector('.winter-toggle');
    if (!layer || !toggle) return;
    const slim = matchMedia('(max-width: 760px)');
    const storageKey = 'clinic-snow-seasonal';
    let wanted = true;
    try { wanted = localStorage.getItem(storageKey) !== 'off'; } catch (_) {}
    function buildFlakes() {
        const batch = document.createDocumentFragment();
        const count = slim.matches ? 26 : 54;
        for (let i = 0; i < count; i++) {
            const flake = document.createElement('span');
            flake.className = 'winter-flake';
            // Different sizes, speeds and trajectories for near and distant crystals.
            const depth = (i * 37 % 53) / 53;
            const speed = 23 - depth * 12 + i % 4;
            const phase = ((i * 17) % count + .5) / count;
            const vars = {
                x: ((i * 61.803 + 7) % 100).toFixed(2) + '%',
                size: Math.round(10 + depth * (slim.matches ? 13 : 20)) + 'px',
                opacity: (.55 + depth * .39).toFixed(2),
                speed: speed.toFixed(2) + 's',
                delay: (-speed * phase).toFixed(2) + 's',
                rest: (phase * 100).toFixed(1) + '%',
                drift: ((i * 31 % 91) - 45) + 'px',
                sway: (i % 2 ? -1 : 1) * (8 + depth * (slim.matches ? 11 : 24)) + 'px',
                breeze: (3 + i * 13 % 7 * .47) + 's',
                angle: (i * 137 % 360) + 'deg',
                turn: (16 + i * 19 % 23) + 's'
            };
            for (const [key, value] of Object.entries(vars)) flake.style.setProperty('--' + key, value);
            batch.appendChild(flake);
        }
        layer.replaceChildren(batch);
    }
    function sync() {
        const enabled = wanted;
        toggle.hidden = false;
        toggle.setAttribute('aria-pressed', String(enabled));
        document.body.classList.toggle('winter-snowing', enabled);
        if (enabled && !layer.children.length) buildFlakes();
        if (!enabled && layer.children.length) layer.replaceChildren();
    }
    toggle.addEventListener('click', () => {
        wanted = !wanted;
        try { localStorage.setItem(storageKey, wanted ? 'on' : 'off'); } catch (_) {}
        sync();
    });
    function listen(m, f) {
        if (m.addEventListener) m.addEventListener('change', f);
        else if (m.addListener) m.addListener(f);
    }
    listen(slim, () => { if (wanted) buildFlakes(); });
    document.addEventListener('visibilitychange', () => document.body.classList.toggle('winter-paused', document.hidden));
    sync();
})();
